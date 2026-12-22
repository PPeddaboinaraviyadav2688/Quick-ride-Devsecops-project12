"""Views for driver registration, availability, requests, rides, and earnings."""
import logging
from decimal import Decimal
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from drivers.models import DriverProfile
from drivers.serializers import (
    DriverAvailabilitySerializer,
    DriverLocationSerializer,
    DriverProfileSerializer,
    DriverRegisterSerializer,
    VehicleSerializer,
)
from users.permissions import IsDriver
from users.serializers import UserProfileUpdateSerializer, UserSummarySerializer

logger = logging.getLogger("quickride.drivers")


class DriverRegisterView(APIView):
    """Register a new QuickRide driver along with vehicle details."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = DriverRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        driver = serializer.save()
        refresh = RefreshToken.for_user(driver.user)
        logger.info("Driver registered driver_id=%s user_id=%s", driver.id, driver.user.id)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSummarySerializer(driver.user).data,
                "driver": DriverProfileSerializer(driver).data,
            },
            status=status.HTTP_201_CREATED,
        )


class DriverProfileView(APIView):
    """Retrieve or update the authenticated driver's profile and user info."""

    permission_classes = [IsDriver]

    def get(self, request):
        driver = DriverProfile.objects.select_related("user", "vehicle").get(user=request.user)
        return Response(DriverProfileSerializer(driver).data, status=status.HTTP_200_OK)

    def patch(self, request):
        driver = DriverProfile.objects.select_related("user", "vehicle").get(user=request.user)
        user_fields = {
            k: v
            for k, v in request.data.items()
            if k in ("first_name", "last_name", "phone", "emergency_contact")
        }
        if user_fields:
            user_ser = UserProfileUpdateSerializer(request.user, data=user_fields, partial=True)
            user_ser.is_valid(raise_exception=True)
            user_ser.save()

        if "license_number" in request.data:
            new_license = str(request.data["license_number"]).strip().upper()
            if DriverProfile.objects.filter(license_number__iexact=new_license).exclude(pk=driver.pk).exists():
                return Response(
                    {"error": "This driving license number is already registered."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            driver.license_number = new_license
            driver.save(update_fields=["license_number", "updated_at"])

        driver.refresh_from_db()
        return Response(DriverProfileSerializer(driver).data, status=status.HTTP_200_OK)


class DriverVehicleView(APIView):
    """Update the authenticated driver's vehicle details."""

    permission_classes = [IsDriver]

    def patch(self, request):
        driver = DriverProfile.objects.select_related("vehicle").get(user=request.user)
        vehicle = driver.vehicle
        serializer = VehicleSerializer(vehicle, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("Driver vehicle updated driver_id=%s vehicle_id=%s", driver.id, vehicle.id)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DriverAvailabilityView(APIView):
    """Toggle driver online/offline status (only approved drivers may go online)."""

    permission_classes = [IsDriver]

    def post(self, request):
        driver = DriverProfile.objects.select_related("user", "vehicle").get(user=request.user)
        serializer = DriverAvailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        want_online = serializer.validated_data["is_online"]
        if want_online and driver.approval_status != DriverProfile.STATUS_APPROVED:
            return Response(
                {
                    "error": f"Your driver account status is {driver.approval_status}. Admin approval is required before going online.",
                    "status_code": status.HTTP_403_FORBIDDEN,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        driver.is_online = want_online
        if "latitude" in serializer.validated_data and "longitude" in serializer.validated_data:
            driver.current_latitude = serializer.validated_data["latitude"]
            driver.current_longitude = serializer.validated_data["longitude"]
            driver.last_location_update = timezone.now()
        driver.save()
        logger.info("Driver availability changed driver_id=%s is_online=%s", driver.id, driver.is_online)
        return Response(DriverProfileSerializer(driver).data, status=status.HTTP_200_OK)


class DriverLocationView(APIView):
    """Update the driver's live or simulated coordinates."""

    permission_classes = [IsDriver]

    def post(self, request):
        from rides.models import Ride

        driver = DriverProfile.objects.get(user=request.user)
        serializer = DriverLocationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        lat = serializer.validated_data["latitude"]
        lng = serializer.validated_data["longitude"]
        now = timezone.now()

        driver.current_latitude = lat
        driver.current_longitude = lng
        driver.last_location_update = now
        driver.save(update_fields=["current_latitude", "current_longitude", "last_location_update", "updated_at"])

        # Keep any active ride synced with driver coordinates
        Ride.objects.filter(
            driver=driver,
            status__in=[Ride.STATUS_ACCEPTED, Ride.STATUS_DRIVER_ARRIVING, Ride.STATUS_IN_PROGRESS],
        ).update(driver_latitude=lat, driver_longitude=lng)

        return Response(
            {
                "latitude": lat,
                "longitude": lng,
                "last_location_update": now.isoformat(),
            },
            status=status.HTTP_200_OK,
        )


class DriverRequestsView(APIView):
    """List pending booking requests available for an online approved driver."""

    permission_classes = [IsDriver]

    def get(self, request):
        from rides.models import Ride
        from rides.serializers import RideSerializer

        driver = DriverProfile.objects.get(user=request.user)
        if driver.approval_status != DriverProfile.STATUS_APPROVED or not driver.is_online:
            return Response({"results": [], "is_online": driver.is_online, "approval_status": driver.approval_status})

        rides = (
            Ride.objects.filter(status=Ride.STATUS_REQUESTED)
            .exclude(rejected_by=driver)
            .select_related("customer", "driver", "driver__user", "driver__vehicle")
            .order_by("-requested_at")
        )
        serializer = RideSerializer(rides, many=True)
        return Response(
            {
                "results": serializer.data,
                "is_online": driver.is_online,
                "approval_status": driver.approval_status,
            }
        )


class DriverRidesView(APIView):
    """List rides assigned to, completed by, or cancelled with this driver."""

    permission_classes = [IsDriver]

    def get(self, request):
        from rides.models import Ride
        from rides.serializers import RideSerializer

        driver = DriverProfile.objects.get(user=request.user)
        qs = (
            Ride.objects.filter(driver=driver)
            .select_related("customer", "driver", "driver__user", "driver__vehicle")
            .order_by("-requested_at")
        )
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter.upper())
        serializer = RideSerializer(qs, many=True)
        return Response({"results": serializer.data})


class DriverEarningsView(APIView):
    """Return total and daily earnings breakdown for the authenticated driver."""

    permission_classes = [IsDriver]

    def get(self, request):
        from rides.models import Ride

        driver = DriverProfile.objects.get(user=request.user)
        completed_qs = Ride.objects.filter(driver=driver, status=Ride.STATUS_COMPLETED).order_by("-completed_at")

        today = timezone.now().date()
        today_agg = completed_qs.filter(completed_at__date=today).aggregate(total=Sum("final_fare"))
        today_earnings = today_agg["total"] or Decimal("0.00")

        recent_rides = [
            {
                "id": r.id,
                "booking_code": r.booking_code,
                "pickup_address": r.pickup_address,
                "drop_address": r.drop_address,
                "distance_km": str(r.estimated_distance_km),
                "fare": str(r.final_fare or r.estimated_fare),
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in completed_qs[:15]
        ]

        return Response(
            {
                "total_earnings": str(driver.total_earnings),
                "today_earnings": str(today_earnings),
                "total_completed_rides": driver.total_rides,
                "rating": str(driver.rating),
                "recent_rides": recent_rides,
            }
        )


class NearbyDriversView(APIView):
    """Return online approved drivers with coordinates for customer map visualization."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        drivers = (
            DriverProfile.objects.filter(
                approval_status=DriverProfile.STATUS_APPROVED,
                is_online=True,
                current_latitude__isnull=False,
                current_longitude__isnull=False,
            )
            .select_related("user", "vehicle")
        )
        items = [
            {
                "id": d.id,
                "name": d.user.full_name,
                "latitude": d.current_latitude,
                "longitude": d.current_longitude,
                "vehicle_type": d.vehicle.vehicle_type if hasattr(d, "vehicle") else "BIKE_STANDARD",
                "vehicle_model": f"{d.vehicle.make} {d.vehicle.model}" if hasattr(d, "vehicle") else "QuickBike",
                "rating": str(d.rating),
            }
            for d in drivers
        ]
        return Response({"results": items})
