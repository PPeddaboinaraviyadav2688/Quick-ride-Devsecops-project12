"""Serializers for driver registration, profile, vehicle, and location updates."""
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from drivers.models import DriverProfile, Vehicle
from users.models import User
from users.serializers import UserSummarySerializer, normalize_phone


class VehicleSerializer(serializers.ModelSerializer):
    """Serializes driver vehicle details."""

    class Meta:
        model = Vehicle
        fields = (
            "id",
            "vehicle_type",
            "make",
            "model",
            "registration_number",
            "color",
            "helmet_available",
        )

    def validate_registration_number(self, value: str) -> str:
        cleaned = value.strip().upper()
        qs = Vehicle.objects.filter(registration_number__iexact=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A vehicle with this registration number is already registered.")
        return cleaned


class DriverProfileSerializer(serializers.ModelSerializer):
    """Serializes driver profile along with nested user and vehicle info."""

    user = UserSummarySerializer(read_only=True)
    vehicle = VehicleSerializer(read_only=True)

    class Meta:
        model = DriverProfile
        fields = (
            "id",
            "user",
            "license_number",
            "approval_status",
            "rejection_reason",
            "is_online",
            "current_latitude",
            "current_longitude",
            "last_location_update",
            "rating",
            "total_rides",
            "total_earnings",
            "vehicle",
            "created_at",
        )
        read_only_fields = (
            "id",
            "approval_status",
            "rejection_reason",
            "is_online",
            "rating",
            "total_rides",
            "total_earnings",
            "created_at",
        )


class DriverRegisterSerializer(serializers.Serializer):
    """Atomically creates a driver User, DriverProfile, and Vehicle."""

    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, style={"input_type": "password"})
    confirm_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=20)
    license_number = serializers.CharField(max_length=50)
    vehicle_type = serializers.ChoiceField(
        choices=Vehicle.VEHICLE_TYPE_CHOICES,
        default=Vehicle.TYPE_STANDARD,
    )
    make = serializers.CharField(max_length=60)
    model = serializers.CharField(max_length=60)
    registration_number = serializers.CharField(max_length=30)
    color = serializers.CharField(max_length=30, required=False, default="Yellow")
    helmet_available = serializers.BooleanField(required=False, default=True)

    def validate_username(self, value: str) -> str:
        username = value.strip()
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError("This username is already taken.")
        return username

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_phone(self, value: str) -> str:
        cleaned = normalize_phone(value)
        if User.objects.filter(phone=cleaned).exists():
            raise serializers.ValidationError("An account with this phone number already exists.")
        return cleaned

    def validate_license_number(self, value: str) -> str:
        cleaned = value.strip().upper()
        if DriverProfile.objects.filter(license_number__iexact=cleaned).exists():
            raise serializers.ValidationError("This driving license number is already registered.")
        return cleaned

    def validate_registration_number(self, value: str) -> str:
        cleaned = value.strip().upper()
        if Vehicle.objects.filter(registration_number__iexact=cleaned).exists():
            raise serializers.ValidationError("This vehicle registration number is already registered.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = User(
            username=validated_data["username"],
            email=validated_data["email"],
            first_name=validated_data["first_name"],
            last_name=validated_data.get("last_name", ""),
            phone=validated_data["phone"],
            role=User.ROLE_DRIVER,
        )
        user.set_password(validated_data["password"])
        user.save()

        driver = DriverProfile.objects.create(
            user=user,
            license_number=validated_data["license_number"],
            approval_status=DriverProfile.STATUS_PENDING,
            current_latitude=12.9716,
            current_longitude=77.5946,
        )

        Vehicle.objects.create(
            driver=driver,
            vehicle_type=validated_data["vehicle_type"],
            make=validated_data["make"],
            model=validated_data["model"],
            registration_number=validated_data["registration_number"],
            color=validated_data.get("color", "Yellow"),
            helmet_available=validated_data.get("helmet_available", True),
        )
        return driver


class DriverAvailabilitySerializer(serializers.Serializer):
    """Validates driver online/offline toggle and optional coordinates."""

    is_online = serializers.BooleanField()
    latitude = serializers.FloatField(required=False, min_value=-90.0, max_value=90.0)
    longitude = serializers.FloatField(required=False, min_value=-180.0, max_value=180.0)


class DriverLocationSerializer(serializers.Serializer):
    """Validates live/simulated driver GPS coordinates."""

    latitude = serializers.FloatField(min_value=-90.0, max_value=90.0)
    longitude = serializers.FloatField(min_value=-180.0, max_value=180.0)
