"""Views for simulated payments and receipts."""
import logging
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from payments.models import Payment
from payments.serializers import PaymentSerializer, SimulatePaymentSerializer
from rides.models import Ride
from users.models import User
from users.permissions import IsCustomer

logger = logging.getLogger("quickride.payments")


class SimulatePaymentView(APIView):
    """Process a simulated payment for a completed ride (no real money movement)."""

    permission_classes = [IsCustomer]

    def post(self, request):
        serializer = SimulatePaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ride_id = serializer.validated_data["ride_id"]
        method = serializer.validated_data["method"]

        with transaction.atomic():
            ride = Ride.objects.select_for_update().filter(pk=ride_id).first()
            if not ride:
                return Response({"error": "Ride not found."}, status=status.HTTP_404_NOT_FOUND)

            if ride.customer_id != request.user.id:
                return Response(
                    {"error": "You can only pay for your own rides."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if ride.status != Ride.STATUS_COMPLETED:
                return Response(
                    {"error": "Payment is only available after ride completion."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if ride.payment_status == Ride.PAYMENT_PAID or hasattr(ride, "payment"):
                return Response(
                    {"error": "This ride has already been paid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            amount = ride.final_fare or ride.estimated_fare
            payment = Payment.objects.create(
                ride=ride,
                customer=request.user,
                amount=amount,
                method=method,
                status=Payment.STATUS_SUCCESS,
            )
            ride.payment_status = Ride.PAYMENT_PAID
            ride.save(update_fields=["payment_status"])

        logger.info(
            "Simulated payment recorded payment_id=%s ride_id=%s method=%s amount=%s",
            payment.id,
            ride.id,
            method,
            amount,
        )
        return Response(
            {
                "message": "Simulated payment completed successfully.",
                "payment": PaymentSerializer(payment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PaymentHistoryView(APIView):
    """List simulated payments for the authenticated customer."""

    permission_classes = [IsCustomer]

    def get(self, request):
        payments = Payment.objects.filter(customer=request.user).select_related("ride")
        return Response({"results": PaymentSerializer(payments, many=True).data})


class RidePaymentReceiptView(APIView):
    """Fetch simulated payment receipt for a given ride."""

    permission_classes = [IsAuthenticated]

    def get(self, request, ride_id):
        payment = get_object_or_404(Payment.objects.select_related("ride"), ride_id=ride_id)
        if (
            payment.customer_id != request.user.id
            and request.user.role != User.ROLE_ADMIN
            and not request.user.is_superuser
        ):
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        return Response(PaymentSerializer(payment).data, status=status.HTTP_200_OK)
