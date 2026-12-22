"""Serializers for simulated ride payments."""
from rest_framework import serializers

from payments.models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    """Serializes simulated payment receipt details."""

    booking_code = serializers.CharField(source="ride.booking_code", read_only=True)
    pickup_address = serializers.CharField(source="ride.pickup_address", read_only=True)
    drop_address = serializers.CharField(source="ride.drop_address", read_only=True)

    class Meta:
        model = Payment
        fields = (
            "id",
            "ride",
            "booking_code",
            "pickup_address",
            "drop_address",
            "amount",
            "method",
            "status",
            "transaction_reference",
            "paid_at",
        )
        read_only_fields = fields


class SimulatePaymentSerializer(serializers.Serializer):
    """Validates simulated payment request payload."""

    ride_id = serializers.IntegerField(min_value=1)
    method = serializers.ChoiceField(
        choices=Payment.METHOD_CHOICES,
        default=Payment.METHOD_UPI,
    )
