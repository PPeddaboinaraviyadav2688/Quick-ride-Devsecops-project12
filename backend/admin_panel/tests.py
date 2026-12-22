"""Unit and API tests for admin management, driver approval, fare config, and reports."""
from decimal import Decimal
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from drivers.models import DriverProfile, Vehicle
from rides.models import FareConfig
from rides.services import ensure_default_fare_configs
from users.models import User


class AdminPanelTests(APITestCase):
    def setUp(self):
        self.test_password = "AdminTestPass!2026"
        self.admin = User.objects.create_user(
            username="admin_test",
            email="admin_test@example.com",
            password=self.test_password,
            phone="+919333300001",
            role=User.ROLE_ADMIN,
        )
        self.customer = User.objects.create_user(
            username="cust_admin_test",
            email="cust_admin@example.com",
            password=self.test_password,
            phone="+919333300002",
            role=User.ROLE_CUSTOMER,
        )
        self.driver_user = User.objects.create_user(
            username="drv_admin_test",
            email="drv_admin@example.com",
            password=self.test_password,
            phone="+919333300003",
            role=User.ROLE_DRIVER,
        )
        self.driver = DriverProfile.objects.create(
            user=self.driver_user,
            license_number="KA01-ADMINTEST-1",
            approval_status=DriverProfile.STATUS_PENDING,
        )
        Vehicle.objects.create(
            driver=self.driver,
            make="TVS",
            model="Jupiter",
            registration_number="KA01AT0001",
        )
        ensure_default_fare_configs()

    def test_non_admin_forbidden(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.get(reverse("admin-reports"))
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_approve_driver_update_fare_and_view_reports(self):
        self.client.force_authenticate(user=self.admin)

        # Approve driver
        approve_res = self.client.post(
            reverse("admin-driver-approval", args=[self.driver.id]),
            {"approval_status": DriverProfile.STATUS_APPROVED},
            format="json",
        )
        self.assertEqual(approve_res.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_res.data["approval_status"], DriverProfile.STATUS_APPROVED)

        # Update fare config
        fare = FareConfig.objects.first()
        fare_res = self.client.patch(
            reverse("admin-fare-update", args=[fare.id]),
            {"per_km_rate": "12.50"},
            format="json",
        )
        self.assertEqual(fare_res.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(fare_res.data["per_km_rate"]), Decimal("12.50"))

        # Reports & Availability
        rep_res = self.client.get(reverse("admin-reports"))
        self.assertEqual(rep_res.status_code, status.HTTP_200_OK)
        self.assertIn("overview", rep_res.data)
        self.assertEqual(rep_res.data["overview"]["total_customers"], 1)

        avail_res = self.client.get(reverse("admin-driver-availability"))
        self.assertEqual(avail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(avail_res.data["summary"]["approved_drivers"], 1)
