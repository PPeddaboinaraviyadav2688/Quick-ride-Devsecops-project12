"""Driver profile and bike vehicle models."""
from decimal import Decimal
from django.conf import settings
from django.db import models


class DriverProfile(models.Model):
    """Stores driver verification, availability, live coordinates, and earnings."""

    STATUS_PENDING = "PENDING"
    STATUS_APPROVED = "APPROVED"
    STATUS_REJECTED = "REJECTED"

    APPROVAL_STATUS_CHOICES = (
        (STATUS_PENDING, "Pending"),
        (STATUS_APPROVED, "Approved"),
        (STATUS_REJECTED, "Rejected"),
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="driver_profile",
    )
    license_number = models.CharField(max_length=50, unique=True)
    approval_status = models.CharField(
        max_length=20,
        choices=APPROVAL_STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )
    rejection_reason = models.CharField(max_length=255, blank=True, default="")
    is_online = models.BooleanField(default=False, db_index=True)
    current_latitude = models.FloatField(null=True, blank=True)
    current_longitude = models.FloatField(null=True, blank=True)
    last_location_update = models.DateTimeField(null=True, blank=True)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=Decimal("5.00"))
    total_rides = models.PositiveIntegerField(default=0)
    total_earnings = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Driver {self.user.username} ({self.approval_status})"


class Vehicle(models.Model):
    """Stores bike taxi vehicle details linked to a driver profile."""

    TYPE_STANDARD = "BIKE_STANDARD"
    TYPE_SAVER = "BIKE_SAVER"
    TYPE_EXPRESS = "BIKE_EXPRESS"

    VEHICLE_TYPE_CHOICES = (
        (TYPE_STANDARD, "QuickBike"),
        (TYPE_SAVER, "QuickBike Saver"),
        (TYPE_EXPRESS, "QuickBike Express"),
    )

    driver = models.OneToOneField(
        DriverProfile,
        on_delete=models.CASCADE,
        related_name="vehicle",
    )
    vehicle_type = models.CharField(
        max_length=20,
        choices=VEHICLE_TYPE_CHOICES,
        default=TYPE_STANDARD,
    )
    make = models.CharField(max_length=60)
    model = models.CharField(max_length=60)
    registration_number = models.CharField(max_length=30, unique=True)
    color = models.CharField(max_length=30, blank=True, default="Yellow")
    helmet_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.make} {self.model} ({self.registration_number})"
