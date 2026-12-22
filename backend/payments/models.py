"""Simulated payment record model (no real payment gateway integration)."""
import secrets
import string
from django.conf import settings
from django.db import models

from rides.models import Ride


def generate_transaction_ref() -> str:
    """Generate a simulated transaction reference like QRPAY-9A4C1F8B."""
    alphabet = string.ascii_uppercase + string.digits
    suffix = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"QRPAY-{suffix}"


class Payment(models.Model):
    """Stores simulated payment receipts for completed rides."""

    METHOD_CASH = "CASH"
    METHOD_UPI = "UPI_SIM"
    METHOD_CARD = "CARD_SIM"
    METHOD_WALLET = "WALLET_SIM"

    METHOD_CHOICES = (
        (METHOD_CASH, "Cash to Captain"),
        (METHOD_UPI, "Simulated UPI"),
        (METHOD_CARD, "Simulated Card"),
        (METHOD_WALLET, "QuickRide Wallet (Sim)"),
    )

    STATUS_PENDING = "PENDING"
    STATUS_SUCCESS = "SUCCESS"
    STATUS_FAILED = "FAILED"

    STATUS_CHOICES = (
        (STATUS_PENDING, "Pending"),
        (STATUS_SUCCESS, "Success"),
        (STATUS_FAILED, "Failed"),
    )

    ride = models.OneToOneField(Ride, on_delete=models.CASCADE, related_name="payment")
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, default=METHOD_UPI)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_SUCCESS)
    transaction_reference = models.CharField(
        max_length=64,
        unique=True,
        default=generate_transaction_ref,
        editable=False,
    )
    paid_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_at"]

    def __str__(self) -> str:
        return f"{self.transaction_reference} ({self.amount} - {self.method})"
