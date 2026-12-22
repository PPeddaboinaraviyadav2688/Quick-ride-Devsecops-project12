"""Fare configuration and Ride booking models."""
from decimal import Decimal
import secrets
import string
from django.conf import settings
from django.db import models


def generate_booking_code() -> str:
    """Generate a readable unique booking code like QR-8F3K29."""
    alphabet = string.ascii_uppercase + string.digits
    token = "".join(secrets.choice(alphabet) for _ in range(6))
    return f"QR-{token}"


def generate_ride_pin() -> str:
    """Generate a 4-digit numeric PIN for ride start verification."""
    return "".join(secrets.choice(string.digits) for _ in range(4))


class FareConfig(models.Model):
    """Admin-managed pricing rules per bike taxi category."""

    TYPE_STANDARD = "BIKE_STANDARD"
    TYPE_SAVER = "BIKE_SAVER"
    TYPE_EXPRESS = "BIKE_EXPRESS"

    RIDE_TYPE_CHOICES = (
        (TYPE_STANDARD, "QuickBike"),
        (TYPE_SAVER, "QuickBike Saver"),
        (TYPE_EXPRESS, "QuickBike Express"),
    )

    ride_type = models.CharField(max_length=20, choices=RIDE_TYPE_CHOICES, unique=True)
    display_name = models.CharField(max_length=60)
    description = models.CharField(max_length=160, blank=True, default="")
    base_fare = models.DecimalField(max_digits=8, decimal_places=2)
    per_km_rate = models.DecimalField(max_digits=8, decimal_places=2)
    per_minute_rate = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("1.00"))
    minimum_fare = models.DecimalField(max_digits=8, decimal_places=2)
    surge_multiplier = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("1.00"))
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["minimum_fare"]

    def __str__(self) -> str:
        return f"{self.display_name} ({self.ride_type})"


class Ride(models.Model):
    """Represents a bike taxi booking lifecycle from request to completion."""

    STATUS_REQUESTED = "REQUESTED"
    STATUS_ACCEPTED = "ACCEPTED"
    STATUS_DRIVER_ARRIVING = "DRIVER_ARRIVING"
    STATUS_IN_PROGRESS = "IN_PROGRESS"
    STATUS_COMPLETED = "COMPLETED"
    STATUS_CANCELLED = "CANCELLED"

    STATUS_CHOICES = (
        (STATUS_REQUESTED, "Requested"),
        (STATUS_ACCEPTED, "Driver Assigned"),
        (STATUS_DRIVER_ARRIVING, "Driver Arriving"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_CANCELLED, "Cancelled"),
    )

    PAYMENT_UNPAID = "UNPAID"
    PAYMENT_PAID = "PAID"

    PAYMENT_STATUS_CHOICES = (
        (PAYMENT_UNPAID, "Unpaid"),
        (PAYMENT_PAID, "Paid"),
    )

    ACTIVE_STATUSES = (
        STATUS_REQUESTED,
        STATUS_ACCEPTED,
        STATUS_DRIVER_ARRIVING,
        STATUS_IN_PROGRESS,
    )

    CANCELLABLE_STATUSES = (
        STATUS_REQUESTED,
        STATUS_ACCEPTED,
        STATUS_DRIVER_ARRIVING,
    )

    booking_code = models.CharField(
        max_length=20,
        unique=True,
        default=generate_booking_code,
        editable=False,
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="customer_rides",
    )
    driver = models.ForeignKey(
        "drivers.DriverProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="driver_rides",
    )
    ride_type = models.CharField(
        max_length=20,
        choices=FareConfig.RIDE_TYPE_CHOICES,
        default=FareConfig.TYPE_STANDARD,
    )
    pickup_address = models.CharField(max_length=255)
    pickup_latitude = models.FloatField()
    pickup_longitude = models.FloatField()
    drop_address = models.CharField(max_length=255)
    drop_latitude = models.FloatField()
    drop_longitude = models.FloatField()

    estimated_distance_km = models.DecimalField(max_digits=8, decimal_places=2)
    estimated_duration_min = models.PositiveIntegerField()
    estimated_fare = models.DecimalField(max_digits=10, decimal_places=2)
    final_fare = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_REQUESTED,
        db_index=True,
    )
    ride_pin = models.CharField(max_length=4, default=generate_ride_pin)
    driver_latitude = models.FloatField(null=True, blank=True)
    driver_longitude = models.FloatField(null=True, blank=True)

    rejected_by = models.ManyToManyField(
        "drivers.DriverProfile",
        blank=True,
        related_name="rejected_rides",
    )
    cancellation_reason = models.CharField(max_length=255, blank=True, default="")
    cancelled_by = models.CharField(max_length=20, blank=True, default="")
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default=PAYMENT_UNPAID,
        db_index=True,
    )

    requested_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-requested_at"]

    def __str__(self) -> str:
        return f"{self.booking_code} ({self.status})"
