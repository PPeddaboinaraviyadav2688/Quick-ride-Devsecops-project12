"""Unit and API tests for driver registration, approval gating, availability, and location."""
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from drivers.models import DriverProfile, Vehicle
from users.models import User


class DriversModuleTests(APITestCase):
    def setUp(self):
        self.register_url = reverse("driver-register")
        self.availability_url = reverse("driver-availability")
        self.location_url = reverse("driver-location")
        self.vehicle_url = reverse("driver-vehicle")
        self.earnings_url = reverse("driver-earnings")
        self.test_password = "DriverPass!2026"

    def _create_driver(self, username="drv1", approval_status=DriverProfile.STATUS_PENDING, phone="+919111111101"):
        user = User.objects.create_user(
            username=username,
            email=f"{username}@example.com",
            password=self.test_password,
            phone=phone,
            first_name="Test",
            last_name="Driver",
            role=User.ROLE_DRIVER,
        )
        profile = DriverProfile.objects.create(
            user=user,
            license_number=f"KA01-{username.upper()}-123",
            approval_status=approval_status,
        )
        Vehicle.objects.create(
            driver=profile,
            vehicle_type=Vehicle.TYPE_STANDARD,
            make="Hero",
            model="Splendor",
            registration_number=f"KA01{username.upper()}99",
        )
        return user, profile

    def test_driver_registration_creates_pending_profile_and_vehicle(self):
        payload = {
            "username": "new_captain",
            "email": "captain@example.com",
            "password": self.test_password,
            "confirm_password": self.test_password,
            "first_name": "Arjun",
            "last_name": "Das",
            "phone": "+919888877777",
            "license_number": "KA02-2023001122",
            "vehicle_type": "BIKE_STANDARD",
            "make": "Honda",
            "model": "Shine",
            "registration_number": "KA02CD1234",
            "color": "Black",
            "helmet_available": True,
        }
        res = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["driver"]["approval_status"], DriverProfile.STATUS_PENDING)
        self.assertEqual(res.data["driver"]["vehicle"]["registration_number"], "KA02CD1234")

    def test_pending_driver_cannot_go_online_but_approved_driver_can(self):
        pending_user, _ = self._create_driver("pend1", DriverProfile.STATUS_PENDING, phone="+919111111101")
        self.client.force_authenticate(user=pending_user)
        res = self.client.post(self.availability_url, {"is_online": True}, format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        approved_user, _ = self._create_driver("appr1", DriverProfile.STATUS_APPROVED, phone="+919111111102")
        self.client.force_authenticate(user=approved_user)
        res_ok = self.client.post(
            self.availability_url,
            {"is_online": True, "latitude": 12.9716, "longitude": 77.5946},
            format="json",
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(res_ok.data["is_online"])

    def test_driver_location_and_vehicle_update_and_earnings(self):
        user, _ = self._create_driver("drv_loc", DriverProfile.STATUS_APPROVED)
        self.client.force_authenticate(user=user)

        loc_res = self.client.post(
            self.location_url,
            {"latitude": 12.98, "longitude": 77.61},
            format="json",
        )
        self.assertEqual(loc_res.status_code, status.HTTP_200_OK)

        veh_res = self.client.patch(
            self.vehicle_url,
            {"color": "Yellow"},
            format="json",
        )
        self.assertEqual(veh_res.status_code, status.HTTP_200_OK)
        self.assertEqual(veh_res.data["color"], "Yellow")

        earn_res = self.client.get(self.earnings_url)
        self.assertEqual(earn_res.status_code, status.HTTP_200_OK)
        self.assertEqual(earn_res.data["total_completed_rides"], 0)
