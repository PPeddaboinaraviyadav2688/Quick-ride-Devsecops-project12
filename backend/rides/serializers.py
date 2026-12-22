"""Serializers for fare estimation, ride creation, and status management."""
from rest_framework import serializers

from drivers.serializers import VehicleSerializer
from rides.models import FareConfig, Ride


class FareConfigSerializer(serializers.ModelSerializer):
    """Serializes bike ride pricing configuration."""

    class Meta:
        model = FareConfig
        fields = (
            "id",
            "ride_type",
            "display_name",
            "description",
            "base_fare",
            "per_km_rate",
            "per_minute_rate",
            "minimum_fare",
            "surge_multiplier",
            "is_active",
            "updated_at",
        )
        read_only_fields = ("id", "ride_type", "updated_at")


class FareEstimateRequestSerializer(serializers.Serializer):
    """Validates pickup and drop coordinates for fare estimation."""

    pickup_latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    pickup_longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)
    drop_latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    drop_longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)

    def validate(self, attrs):
        if (
            abs(attrs["pickup_latitude"] - attrs["drop_latitude"]) < 1e-5
            and abs(attrs["pickup_longitude"] - attrs["drop_longitude"]) < 1e-5
        ):
            raise serializers.ValidationError("Pickup and destination locations must be different.")
        return attrs


class RideCreateSerializer(serializers.Serializer):
    """Validates ride booking payload from a customer."""

    ride_type = serializers.ChoiceField(
        choices=FareConfig.RIDE_TYPE_CHOICES,
        default=FareConfig.TYPE_STANDARD,
    )
    pickup_address = serializers.CharField(max_length=255)
    pickup_latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    pickup_longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)
    drop_address = serializers.CharField(max_length=255)
    drop_latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    drop_longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)

    def validate(self, attrs):
        if (
            abs(attrs["pickup_latitude"] - attrs["drop_latitude"]) < 1e-5
            and abs(attrs["pickup_longitude"] - attrs["drop_longitude"]) < 1e-5
        ):
            raise serializers.ValidationError("Pickup and destination locations cannot be identical.")
        return attrs


class RideDriverSummarySerializer(serializers.Serializer):
    """Compact driver & vehicle info attached to a Ride response."""

    id = serializers.IntegerField()
    name = serializers.SerializerMethodField()
    phone = serializers.CharField(source="user.phone")
    rating = serializers.DecimalField(max_digits=3, decimal_places=2)
    vehicle = VehicleSerializer()

    def get_name(self, obj) -> str:
        return obj.user.full_name


class RideSerializer(serializers.ModelSerializer):
    """Full ride representation with customer, driver, payment, and PIN visibility rules."""

    customer_name = serializers.SerializerMethodField()
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    driver_details = serializers.SerializerMethodField()
    ride_pin = serializers.SerializerMethodField()

    class Meta:
        model = Ride
        fields = (
            "id",
            "booking_code",
            "customer",
            "customer_name",
            "customer_phone",
            "driver",
            "driver_details",
            "ride_type",
            "pickup_address",
            "pickup_latitude",
            "pickup_longitude",
            "drop_address",
            "drop_latitude",
            "drop_longitude",
            "estimated_distance_km",
            "estimated_duration_min",
            "estimated_fare",
            "final_fare",
            "status",
            "ride_pin",
            "driver_latitude",
            "driver_longitude",
            "cancellation_reason",
            "cancelled_by",
            "payment_status",
            "requested_at",
            "accepted_at",
            "started_at",
            "completed_at",
            "cancelled_at",
        )

    def get_customer_name(self, obj) -> str:
        return obj.customer.full_name

    def get_driver_details(self, obj):
        if not obj.driver:
            return None
        return RideDriverSummarySerializer(obj.driver).data

    def get_ride_pin(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        # Only customer who booked the ride or admin sees the 4-digit start PIN
        if request.user.id == obj.customer_id or request.user.role == "ADMIN" or request.user.is_superuser:
            return obj.ride_pin
        return None


class RideCancelSerializer(serializers.Serializer):
    """Validates optional cancellation reason."""

    reason = serializers.CharField(max_length=255, required=False, allow_blank=True, default="Cancelled by user")


class RideStatusUpdateSerializer(serializers.Serializer):
    """Validates driver status transitions and ride PIN verification."""

    status = serializers.ChoiceField(
        choices=[
            Ride.STATUS_DRIVER_ARRIVING,
            Ride.STATUS_IN_PROGRESS,
            Ride.STATUS_COMPLETED,
        ]
    )
    ride_pin = serializers.CharField(max_length=4, required=False, allow_blank=True)
