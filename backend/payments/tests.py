"""Unit and API tests for simulated payments and receipts."""
from decimal import Decimal
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from rides.models import Ride
from users.models import User


class SimulatedPaymentsTests(APITestCase):
    def setUp(self):
        self.test_password = "PayTestPass!2026"
        self.customer = User.objects.create_user(
            username="pay_cust",
            email="pay_cust@example.com",
            password=self.test_password,
            phone="+919444411111",
            role=User.ROLE_CUSTOMER,
        )
        self.completed_ride = Ride.objects.create(
            customer=self.customer,
            pickup_address="Point A",
            pickup_latitude=12.97,
            pickup_longitude=77.59,
            drop_address="Point B",
            drop_latitude=12.98,
            drop_longitude=77.62,
            estimated_distance_km=Decimal("4.20"),
            estimated_duration_min=11,
            estimated_fare=Decimal("68.80"),
            final_fare=Decimal("68.80"),
            status=Ride.STATUS_COMPLETED,
        )

    def test_simulate_payment_and_prevent_duplicate(self):
        self.client.force_authenticate(user=self.customer)
        url = reverse("simulate-payment")

        res = self.client.post(
            url,
            {"ride_id": self.completed_ride.id, "method": "UPI_SIM"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["payment"]["status"], "SUCCESS")

        self.completed_ride.refresh_from_db()
        self.assertEqual(self.completed_ride.payment_status, Ride.PAYMENT_PAID)

        # Duplicate payment blocked
        dup_res = self.client.post(
            url,
            {"ride_id": self.completed_ride.id, "method": "CASH"},
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Receipt accessible
        receipt_res = self.client.get(reverse("ride-payment-receipt", args=[self.completed_ride.id]))
        self.assertEqual(receipt_res.status_code, status.HTTP_200_OK)
        self.assertEqual(receipt_res.data["amount"], "68.80")
