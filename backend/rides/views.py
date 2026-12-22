"""Views for fare estimation, ride booking, tracking, and driver lifecycle actions."""
import logging
from decimal import Decimal
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from drivers.models import DriverProfile
from rides.models import FareConfig, Ride
from rides.serializers import (
    FareConfigSerializer,
    FareEstimateRequestSerializer,
    RideCancelSerializer,
    RideCreateSerializer,
    RideSerializer,
    RideStatusUpdateSerializer,
)
from rides.services import (
    advance_simulated_coordinate,
    build_fare_estimates,
    compute_fare_for_config,
    ensure_default_fare_configs,
    estimate_route_metrics,
    get_simulation_target,
)
from users.models import User
from users.permissions import IsCustomer, IsDriver

logger = logging.getLogger("quickride.rides")


class FareOptionsView(APIView):
    """List active bike ride options and their pricing rules."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        ensure_default_fare_configs()
        configs = FareConfig.objects.filter(is_active=True).order_by("minimum_fare")
        return Response({"results": FareConfigSerializer(configs, many=True).data})


class FareEstimateView(APIView):
    """Calculate distance, ETA, and estimated fare across bike tiers."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = FareEstimateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        estimate = build_fare_estimates(
            data["pickup_latitude"],
            data["pickup_longitude"],
            data["drop_latitude"],
            data["drop_longitude"],
        )
        return Response(estimate, status=status.HTTP_200_OK)


class RideListCreateView(APIView):
    """List authenticated user's rides or create a new customer ride booking."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Ride.objects.select_related("customer", "driver", "driver__user", "driver__vehicle")
        if request.user.role == User.ROLE_CUSTOMER:
            qs = qs.filter(customer=request.user)
        elif request.user.role == User.ROLE_DRIVER:
            qs = qs.filter(driver__user=request.user)
        elif request.user.role != User.ROLE_ADMIN and not request.user.is_superuser:
            qs = qs.none()

        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter.upper())

        serializer = RideSerializer(qs.order_by("-requested_at"), many=True, context={"request": request})
        return Response({"results": serializer.data})

    def post(self, request):
        if request.user.role != User.ROLE_CUSTOMER:
            return Response(
                {"error": "Only customers can book rides.", "status_code": status.HTTP_403_FORBIDDEN},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = RideCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # Prevent overlapping active rides for the same customer
        existing_active = Ride.objects.filter(
            customer=request.user,
            status__in=Ride.ACTIVE_STATUSES,
        ).first()
        if existing_active:
            return Response(
                {
                    "error": f"You already have an active ride ({existing_active.booking_code}). Complete or cancel it before booking another.",
                    "active_ride_id": existing_active.id,
                    "status_code": status.HTTP_400_BAD_REQUEST,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        ensure_default_fare_configs()
        fare_config = FareConfig.objects.filter(ride_type=data["ride_type"], is_active=True).first()
        if not fare_config:
            return Response(
                {"error": "Selected ride type is currently unavailable."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        distance_km, duration_min = estimate_route_metrics(
            data["pickup_latitude"],
            data["pickup_longitude"],
            data["drop_latitude"],
            data["drop_longitude"],
        )
        est_fare = compute_fare_for_config(fare_config, distance_km, duration_min)

        ride = Ride.objects.create(
            customer=request.user,
            ride_type=data["ride_type"],
            pickup_address=data["pickup_address"].strip(),
            pickup_latitude=data["pickup_latitude"],
            pickup_longitude=data["pickup_longitude"],
            drop_address=data["drop_address"].strip(),
            drop_latitude=data["drop_latitude"],
            drop_longitude=data["drop_longitude"],
            estimated_distance_km=distance_km,
            estimated_duration_min=duration_min,
            estimated_fare=est_fare,
            status=Ride.STATUS_REQUESTED,
        )

        online_drivers_count = DriverProfile.objects.filter(
            approval_status=DriverProfile.STATUS_APPROVED,
            is_online=True,
        ).count()

        logger.info(
            "Ride booked ride_id=%s code=%s customer_id=%s fare=%s",
            ride.id,
            ride.booking_code,
            request.user.id,
            est_fare,
        )
        payload = RideSerializer(ride, context={"request": request}).data
        payload["online_drivers_nearby"] = online_drivers_count
        return Response(payload, status=status.HTTP_201_CREATED)


class ActiveRideView(APIView):
    """Return the authenticated customer or driver's current active ride, if any."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Ride.objects.select_related("customer", "driver", "driver__user", "driver__vehicle")
        if request.user.role == User.ROLE_CUSTOMER:
            ride = qs.filter(customer=request.user, status__in=Ride.ACTIVE_STATUSES).first()
        elif request.user.role == User.ROLE_DRIVER:
            ride = qs.filter(driver__user=request.user, status__in=Ride.ACTIVE_STATUSES).first()
        else:
            ride = None

        if not ride:
            return Response({"active_ride": None}, status=status.HTTP_200_OK)

        return Response(
            {"active_ride": RideSerializer(ride, context={"request": request}).data},
            status=status.HTTP_200_OK,
        )


class RideDetailView(APIView):
    """Retrieve details of a specific ride with role-appropriate access control."""

    permission_classes = [IsAuthenticated]

    def get(self, request, ride_id):
        ride = get_object_or_404(
            Ride.objects.select_related("customer", "driver", "driver__user", "driver__vehicle"),
            pk=ride_id,
        )
        user = request.user
        allowed = (
            ride.customer_id == user.id
            or (ride.driver and ride.driver.user_id == user.id)
            or user.role == User.ROLE_ADMIN
            or user.is_superuser
            or (
                user.role == User.ROLE_DRIVER
                and ride.status == Ride.STATUS_REQUESTED
            )
        )
        if not allowed:
            return Response(
                {"error": "You do not have permission to view this ride."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(RideSerializer(ride, context={"request": request}).data, status=status.HTTP_200_OK)


class RideCancelView(APIView):
    """Allow the booking customer or assigned driver to cancel a ride before it starts."""

    permission_classes = [IsAuthenticated]

    def post(self, request, ride_id):
        ride = get_object_or_404(Ride, pk=ride_id)
        user = request.user

        is_owner = ride.customer_id == user.id
        is_assigned_driver = bool(ride.driver and ride.driver.user_id == user.id)
        is_admin = user.role == User.ROLE_ADMIN or user.is_superuser

        if not (is_owner or is_assigned_driver or is_admin):
            return Response(
                {"error": "You do not have permission to cancel this ride."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if ride.status not in Ride.CANCELLABLE_STATUSES:
            return Response(
                {"error": f"Ride cannot be cancelled once it is {ride.status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = RideCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ride.status = Ride.STATUS_CANCELLED
        ride.cancellation_reason = serializer.validated_data["reason"] or "Cancelled"
        ride.cancelled_by = user.role
        ride.cancelled_at = timezone.now()
        ride.save()

        logger.info("Ride cancelled ride_id=%s by_user_id=%s role=%s", ride.id, user.id, user.role)
        return Response(RideSerializer(ride, context={"request": request}).data, status=status.HTTP_200_OK)


class RideAcceptView(APIView):
    """Allow an online approved driver to atomically accept a REQUESTED ride."""

    permission_classes = [IsDriver]

    def post(self, request, ride_id):
        driver = get_object_or_404(DriverProfile, user=request.user)
        if driver.approval_status != DriverProfile.STATUS_APPROVED:
            return Response(
                {"error": "Only approved drivers can accept rides."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not driver.is_online:
            return Response(
                {"error": "Go online before accepting ride requests."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if Ride.objects.filter(driver=driver, status__in=Ride.ACTIVE_STATUSES).exists():
            return Response(
                {"error": "You already have an active ride in progress."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            ride = Ride.objects.select_for_update().filter(pk=ride_id).first()
            if not ride:
                return Response({"error": "Ride not found."}, status=status.HTTP_404_NOT_FOUND)
            if ride.status != Ride.STATUS_REQUESTED:
                return Response(
                    {"error": f"Ride is no longer available (current status: {ride.status})."},
                    status=status.HTTP_409_CONFLICT,
                )

            # Place simulated driver ~500m from pickup if driver has no coordinates yet
            start_lat = driver.current_latitude or round(ride.pickup_latitude + 0.0045, 6)
            start_lng = driver.current_longitude or round(ride.pickup_longitude + 0.0045, 6)

            ride.driver = driver
            ride.status = Ride.STATUS_ACCEPTED
            ride.accepted_at = timezone.now()
            ride.driver_latitude = start_lat
            ride.driver_longitude = start_lng
            ride.save()

        logger.info("Ride accepted ride_id=%s driver_id=%s", ride.id, driver.id)
        return Response(RideSerializer(ride, context={"request": request}).data, status=status.HTTP_200_OK)


class RideRejectView(APIView):
    """Record that an online driver declined a REQUESTED ride."""

    permission_classes = [IsDriver]

    def post(self, request, ride_id):
        driver = get_object_or_404(DriverProfile, user=request.user)
        ride = get_object_or_404(Ride, pk=ride_id)
        if ride.status != Ride.STATUS_REQUESTED:
            return Response(
                {"error": "Only pending requested rides can be rejected."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ride.rejected_by.add(driver)
        logger.info("Ride rejected ride_id=%s driver_id=%s", ride.id, driver.id)
        return Response({"detail": "Ride request declined."}, status=status.HTTP_200_OK)


class RideStatusUpdateView(APIView):
    """Advance an active ride through ARRIVING -> IN_PROGRESS (with PIN) -> COMPLETED."""

    permission_classes = [IsDriver]

    def post(self, request, ride_id):
        driver = get_object_or_404(DriverProfile, user=request.user)
        ride = get_object_or_404(Ride, pk=ride_id)

        if ride.driver_id != driver.id:
            return Response(
                {"error": "You are not assigned to this ride."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = RideStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_status = serializer.validated_data["status"]
        provided_pin = serializer.validated_data.get("ride_pin", "").strip()

        if target_status == Ride.STATUS_DRIVER_ARRIVING:
            if ride.status != Ride.STATUS_ACCEPTED:
                return Response(
                    {"error": f"Cannot mark arriving from status {ride.status}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            ride.status = Ride.STATUS_DRIVER_ARRIVING
            ride.save(update_fields=["status"])

        elif target_status == Ride.STATUS_IN_PROGRESS:
            if ride.status not in (Ride.STATUS_ACCEPTED, Ride.STATUS_DRIVER_ARRIVING):
                return Response(
                    {"error": f"Cannot start ride from status {ride.status}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if provided_pin != ride.ride_pin:
                return Response(
                    {"error": "Invalid 4-digit Ride PIN. Ask the customer for their booking PIN."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            ride.status = Ride.STATUS_IN_PROGRESS
            ride.started_at = timezone.now()
            ride.driver_latitude = ride.pickup_latitude
            ride.driver_longitude = ride.pickup_longitude
            ride.save(update_fields=["status", "started_at", "driver_latitude", "driver_longitude"])

        elif target_status == Ride.STATUS_COMPLETED:
            if ride.status != Ride.STATUS_IN_PROGRESS:
                return Response(
                    {"error": "Ride must be IN_PROGRESS before completing."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            with transaction.atomic():
                ride.status = Ride.STATUS_COMPLETED
                ride.completed_at = timezone.now()
                ride.final_fare = ride.estimated_fare
                ride.driver_latitude = ride.drop_latitude
                ride.driver_longitude = ride.drop_longitude
                ride.save()

                driver.total_rides += 1
                driver.total_earnings = (driver.total_earnings or Decimal("0.00")) + ride.final_fare
                driver.current_latitude = ride.drop_latitude
                driver.current_longitude = ride.drop_longitude
                driver.last_location_update = timezone.now()
                driver.save()

        logger.info("Ride status updated ride_id=%s status=%s driver_id=%s", ride.id, ride.status, driver.id)
        return Response(RideSerializer(ride, context={"request": request}).data, status=status.HTTP_200_OK)


class RideSimulateLocationStepView(APIView):
    """
    Advance the simulated driver position toward pickup or destination.
    Provides smooth, free OpenStreetMap/Leaflet live tracking without paid APIs.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request, ride_id):
        ride = get_object_or_404(Ride, pk=ride_id)
        user = request.user
        allowed = (
            ride.customer_id == user.id
            or (ride.driver and ride.driver.user_id == user.id)
            or user.role == User.ROLE_ADMIN
        )
        if not allowed:
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)

        if ride.status not in (
            Ride.STATUS_ACCEPTED,
            Ride.STATUS_DRIVER_ARRIVING,
            Ride.STATUS_IN_PROGRESS,
        ):
            return Response(
                {
                    "ride": RideSerializer(ride, context={"request": request}).data,
                    "remaining_km": 0.0,
                    "arrived": False,
                },
                status=status.HTTP_200_OK,
            )

        current_lat = ride.driver_latitude or ride.pickup_latitude + 0.004
        current_lng = ride.driver_longitude or ride.pickup_longitude + 0.004
        target_lat, target_lng = get_simulation_target(ride)

        new_lat, new_lng, remaining_km = advance_simulated_coordinate(
            current_lat,
            current_lng,
            target_lat,
            target_lng,
            step_fraction=0.35,
        )

        if ride.status == Ride.STATUS_ACCEPTED:
            ride.status = Ride.STATUS_DRIVER_ARRIVING

        ride.driver_latitude = new_lat
        ride.driver_longitude = new_lng
        ride.save(update_fields=["status", "driver_latitude", "driver_longitude"])

        if ride.driver:
            ride.driver.current_latitude = new_lat
            ride.driver.current_longitude = new_lng
            ride.driver.last_location_update = timezone.now()
            ride.driver.save(update_fields=["current_latitude", "current_longitude", "last_location_update"])

        return Response(
            {
                "ride": RideSerializer(ride, context={"request": request}).data,
                "remaining_km": remaining_km,
                "arrived": remaining_km <= 0.05,
            },
            status=status.HTTP_200_OK,
        )
