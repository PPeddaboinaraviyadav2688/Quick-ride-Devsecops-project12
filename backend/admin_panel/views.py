"""Views for admin management: customers, drivers, bookings, fares, and reports."""
import logging
from datetime import timedelta
from decimal import Decimal
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_panel.serializers import (
    AdminCustomerSerializer,
    CustomerStatusUpdateSerializer,
    DriverApprovalSerializer,
)
from drivers.models import DriverProfile
from drivers.serializers import DriverProfileSerializer
from payments.models import Payment
from rides.models import FareConfig, Ride
from rides.serializers import FareConfigSerializer, RideSerializer
from rides.services import ensure_default_fare_configs
from users.models import User
from users.permissions import IsAdminRole

logger = logging.getLogger("quickride.admin")


class AdminCustomerListView(APIView):
    """List and search all customer accounts."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        search = request.query_params.get("search", "").strip()
        qs = User.objects.filter(role=User.ROLE_CUSTOMER).annotate(
            total_rides=Count("customer_rides")
        )
        if search:
            qs = qs.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone__icontains=search)
            )
        serializer = AdminCustomerSerializer(qs.order_by("-created_at"), many=True)
        return Response({"results": serializer.data})


class AdminCustomerStatusView(APIView):
    """Activate or deactivate a customer account."""

    permission_classes = [IsAdminRole]

    def patch(self, request, user_id):
        customer = get_object_or_404(User, pk=user_id, role=User.ROLE_CUSTOMER)
        serializer = CustomerStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer.is_active = serializer.validated_data["is_active"]
        customer.save(update_fields=["is_active", "updated_at"])
        logger.info(
            "Admin updated customer status admin_id=%s customer_id=%s is_active=%s",
            request.user.id,
            customer.id,
            customer.is_active,
        )
        return Response(
            {
                "id": customer.id,
                "username": customer.username,
                "is_active": customer.is_active,
            },
            status=status.HTTP_200_OK,
        )


class AdminDriverListView(APIView):
    """List and filter all driver accounts with vehicle and approval details."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = DriverProfile.objects.select_related("user", "vehicle").order_by("-created_at")
        approval = request.query_params.get("approval_status", "").strip().upper()
        online = request.query_params.get("is_online", "").strip().lower()
        search = request.query_params.get("search", "").strip()

        if approval in (
            DriverProfile.STATUS_PENDING,
            DriverProfile.STATUS_APPROVED,
            DriverProfile.STATUS_REJECTED,
        ):
            qs = qs.filter(approval_status=approval)

        if online in ("true", "false"):
            qs = qs.filter(is_online=(online == "true"))

        if search:
            qs = qs.filter(
                Q(user__username__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__phone__icontains=search)
                | Q(license_number__icontains=search)
                | Q(vehicle__registration_number__icontains=search)
            )

        return Response({"results": DriverProfileSerializer(qs, many=True).data})


class AdminDriverApprovalView(APIView):
    """Approve or reject a driver account."""

    permission_classes = [IsAdminRole]

    def post(self, request, driver_id):
        driver = get_object_or_404(DriverProfile.objects.select_related("user", "vehicle"), pk=driver_id)
        serializer = DriverApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["approval_status"]
        reason = serializer.validated_data.get("rejection_reason", "")

        driver.approval_status = new_status
        driver.rejection_reason = reason if new_status == DriverProfile.STATUS_REJECTED else ""
        if new_status != DriverProfile.STATUS_APPROVED:
            driver.is_online = False
        driver.save()

        logger.info(
            "Admin updated driver approval admin_id=%s driver_id=%s status=%s",
            request.user.id,
            driver.id,
            new_status,
        )
        return Response(DriverProfileSerializer(driver).data, status=status.HTTP_200_OK)


class AdminDriverAvailabilityView(APIView):
    """View live availability summary and coordinates of all approved drivers."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        drivers = DriverProfile.objects.select_related("user", "vehicle").order_by("-is_online", "user__username")
        active_driver_ids = set(
            Ride.objects.filter(status__in=Ride.ACTIVE_STATUSES, driver__isnull=False).values_list(
                "driver_id", flat=True
            )
        )

        items = []
        online_count = 0
        busy_count = 0
        approved_count = 0

        for d in drivers:
            if d.approval_status == DriverProfile.STATUS_APPROVED:
                approved_count += 1
            if d.is_online:
                online_count += 1
            on_ride = d.id in active_driver_ids
            if on_ride:
                busy_count += 1

            items.append(
                {
                    "id": d.id,
                    "name": d.user.full_name,
                    "username": d.user.username,
                    "phone": d.user.phone,
                    "approval_status": d.approval_status,
                    "is_online": d.is_online,
                    "on_active_ride": on_ride,
                    "current_latitude": d.current_latitude,
                    "current_longitude": d.current_longitude,
                    "last_location_update": d.last_location_update.isoformat() if d.last_location_update else None,
                    "vehicle": (
                        f"{d.vehicle.make} {d.vehicle.model} ({d.vehicle.registration_number})"
                        if hasattr(d, "vehicle")
                        else "Unassigned"
                    ),
                }
            )

        return Response(
            {
                "summary": {
                    "total_drivers": drivers.count(),
                    "approved_drivers": approved_count,
                    "online_drivers": online_count,
                    "busy_drivers": busy_count,
                    "available_idle_drivers": max(0, online_count - busy_count),
                },
                "drivers": items,
            }
        )


class AdminBookingsListView(APIView):
    """View and filter all platform ride bookings."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = Ride.objects.select_related("customer", "driver", "driver__user", "driver__vehicle").order_by(
            "-requested_at"
        )
        status_filter = request.query_params.get("status", "").strip().upper()
        search = request.query_params.get("search", "").strip()

        if status_filter:
            qs = qs.filter(status=status_filter)

        if search:
            qs = qs.filter(
                Q(booking_code__icontains=search)
                | Q(customer__username__icontains=search)
                | Q(pickup_address__icontains=search)
                | Q(drop_address__icontains=search)
            )

        return Response({"results": RideSerializer(qs[:200], many=True, context={"request": request}).data})


class AdminFareListView(APIView):
    """List all ride fare configurations for admin management."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        ensure_default_fare_configs()
        configs = FareConfig.objects.all().order_by("minimum_fare")
        return Response({"results": FareConfigSerializer(configs, many=True).data})


class AdminFareUpdateView(APIView):
    """Update fare pricing configuration for a specific bike tier."""

    permission_classes = [IsAdminRole]

    def patch(self, request, fare_id):
        config = get_object_or_404(FareConfig, pk=fare_id)
        serializer = FareConfigSerializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("Admin updated fare config admin_id=%s fare_id=%s", request.user.id, fare_id)
        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminReportsView(APIView):
    """Aggregate booking, revenue, and operational metrics for admins."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        now = timezone.now()
        today = now.date()

        total_bookings = Ride.objects.count()
        status_counts_qs = Ride.objects.values("status").annotate(count=Count("id"))
        status_counts = {row["status"]: row["count"] for row in status_counts_qs}

        total_revenue = (
            Ride.objects.filter(status=Ride.STATUS_COMPLETED).aggregate(total=Sum("final_fare"))["total"]
            or Decimal("0.00")
        )
        collected_payments = (
            Payment.objects.filter(status=Payment.STATUS_SUCCESS).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        today_bookings = Ride.objects.filter(requested_at__date=today).count()
        today_revenue = (
            Ride.objects.filter(status=Ride.STATUS_COMPLETED, completed_at__date=today).aggregate(
                total=Sum("final_fare")
            )["total"]
            or Decimal("0.00")
        )

        # Last 7 days daily breakdown
        daily_trend = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            day_rides = Ride.objects.filter(requested_at__date=day)
            day_rev = (
                day_rides.filter(status=Ride.STATUS_COMPLETED).aggregate(total=Sum("final_fare"))["total"]
                or Decimal("0.00")
            )
            daily_trend.append(
                {
                    "date": day.isoformat(),
                    "bookings": day_rides.count(),
                    "completed": day_rides.filter(status=Ride.STATUS_COMPLETED).count(),
                    "revenue": str(day_rev),
                }
            )

        return Response(
            {
                "overview": {
                    "total_bookings": total_bookings,
                    "completed_bookings": status_counts.get(Ride.STATUS_COMPLETED, 0),
                    "cancelled_bookings": status_counts.get(Ride.STATUS_CANCELLED, 0),
                    "active_bookings": sum(status_counts.get(s, 0) for s in Ride.ACTIVE_STATUSES),
                    "total_revenue": str(total_revenue),
                    "collected_payments": str(collected_payments),
                    "today_bookings": today_bookings,
                    "today_revenue": str(today_revenue),
                    "total_customers": User.objects.filter(role=User.ROLE_CUSTOMER).count(),
                    "total_drivers": DriverProfile.objects.count(),
                    "pending_driver_approvals": DriverProfile.objects.filter(
                        approval_status=DriverProfile.STATUS_PENDING
                    ).count(),
                    "online_drivers": DriverProfile.objects.filter(
                        approval_status=DriverProfile.STATUS_APPROVED, is_online=True
                    ).count(),
                },
                "status_breakdown": status_counts,
                "daily_trend": daily_trend,
            }
        )
