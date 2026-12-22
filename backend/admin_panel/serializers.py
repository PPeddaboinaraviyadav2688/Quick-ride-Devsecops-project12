"""Serializers for QuickRide admin management endpoints."""
from rest_framework import serializers

from drivers.models import DriverProfile
from users.models import User


class AdminCustomerSerializer(serializers.ModelSerializer):
    """Customer summary with ride count for admin management."""

    full_name = serializers.ReadOnlyField()
    total_rides = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "is_active",
            "total_rides",
            "created_at",
        )


class CustomerStatusUpdateSerializer(serializers.Serializer):
    """Validates toggling a customer's active flag."""

    is_active = serializers.BooleanField()


class DriverApprovalSerializer(serializers.Serializer):
    """Validates admin approval or rejection of a driver account."""

    approval_status = serializers.ChoiceField(
        choices=[
            DriverProfile.STATUS_APPROVED,
            DriverProfile.STATUS_REJECTED,
            DriverProfile.STATUS_PENDING,
        ]
    )
    rejection_reason = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
