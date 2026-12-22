"""Unit and API tests for fare estimation, ride booking, lifecycle, and simulation."""
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from drivers.models import DriverProfile, Vehicle
from rides.models import Ride
from users.models import User


class RidesLifecycleTests(APITestCase):
    def setUp(self):
        self.test_password = "RideTestPass!2026"
        self.customer = User.objects.create_user(
            username="cust_ride",
            email="cust_ride@example.com",
            password=self.test_password,
            phone="+919555511111",
            role=User.ROLE_CUSTOMER,
        )
        self.driver_user = User.objects.create_user(
            username="drv_ride",
            email="drv_ride@example.com",
            password=self.test_password,
            phone="+919555522222",
            role=User.ROLE_DRIVER,
        )
        self.driver = DriverProfile.objects.create(
            user=self.driver_user,
            license_number="KA01-RIDETEST-1",
            approval_status=DriverProfile.STATUS_APPROVED,
            is_online=True,
            current_latitude=12.9780,
            current_longitude=77.6400,
        )
        Vehicle.objects.create(
            driver=self.driver,
            vehicle_type=Vehicle.TYPE_STANDARD,
            make="Bajaj",
            model="Pulsar 150",
            registration_number="KA01RT1001",
        )

    def test_fare_estimate_and_full_ride_lifecycle(self):
        self.client.force_authenticate(user=self.customer)

        # 1. Estimate fare
        est_res = self.client.post(
            reverse("fare-estimate"),
            {
                "pickup_latitude": 12.9784,
                "pickup_longitude": 77.6408,
                "drop_latitude": 12.9756,
                "drop_longitude": 77.6066,
            },
            format="json",
        )
        self.assertEqual(est_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(est_res.data["options"]), 3)

        # 2. Book ride
        book_res = self.client.post(
            reverse("ride-list-create"),
            {
                "ride_type": "BIKE_STANDARD",
                "pickup_address": "Indiranagar Metro",
                "pickup_latitude": 12.9784,
                "pickup_longitude": 77.6408,
                "drop_address": "MG Road Metro",
                "drop_latitude": 12.9756,
                "drop_longitude": 77.6066,
            },
            format="json",
        )
        self.assertEqual(book_res.status_code, status.HTTP_201_CREATED)
        ride_id = book_res.data["id"]
        ride_pin = book_res.data["ride_pin"]
        self.assertEqual(len(ride_pin), 4)

        # Prevent second active booking
        dup_res = self.client.post(
            reverse("ride-list-create"),
            {
                "ride_type": "BIKE_STANDARD",
                "pickup_address": "Indiranagar",
                "pickup_latitude": 12.9784,
                "pickup_longitude": 77.6408,
                "drop_address": "Koramangala",
                "drop_latitude": 12.9352,
                "drop_longitude": 77.6245,
            },
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Driver accepts ride
        self.client.force_authenticate(user=self.driver_user)
        accept_res = self.client.post(reverse("ride-accept", args=[ride_id]), {}, format="json")
        self.assertEqual(accept_res.status_code, status.HTTP_200_OK)
        self.assertEqual(accept_res.data["status"], Ride.STATUS_ACCEPTED)
        # PIN should be hidden from driver
        self.assertIsNone(accept_res.data["ride_pin"])

        # 4. Simulate location step
        sim_res = self.client.post(reverse("ride-simulate-step", args=[ride_id]), {}, format="json")
        self.assertEqual(sim_res.status_code, status.HTTP_200_OK)
        self.assertEqual(sim_res.data["ride"]["status"], Ride.STATUS_DRIVER_ARRIVING)

        # 5. Start ride with wrong PIN fails
        bad_start = self.client.post(
            reverse("ride-status", args=[ride_id]),
            {"status": Ride.STATUS_IN_PROGRESS, "ride_pin": "0000" if ride_pin != "0000" else "9999"},
            format="json",
        )
        self.assertEqual(bad_start.status_code, status.HTTP_400_BAD_REQUEST)

        # 6. Start ride with valid PIN succeeds
        good_start = self.client.post(
            reverse("ride-status", args=[ride_id]),
            {"status": Ride.STATUS_IN_PROGRESS, "ride_pin": ride_pin},
            format="json",
        )
        self.assertEqual(good_start.status_code, status.HTTP_200_OK)
        self.assertEqual(good_start.data["status"], Ride.STATUS_IN_PROGRESS)

        # 7. Customer cannot cancel after IN_PROGRESS
        self.client.force_authenticate(user=self.customer)
        cancel_fail = self.client.post(reverse("ride-cancel", args=[ride_id]), {"reason": "Late"}, format="json")
        self.assertEqual(cancel_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # 8. Driver completes ride
        self.client.force_authenticate(user=self.driver_user)
        complete_res = self.client.post(
            reverse("ride-status", args=[ride_id]),
            {"status": Ride.STATUS_COMPLETED},
            format="json",
        )
        self.assertEqual(complete_res.status_code, status.HTTP_200_OK)
        self.assertEqual(complete_res.data["status"], Ride.STATUS_COMPLETED)

        self.driver.refresh_from_db()
        self.assertEqual(self.driver.total_rides, 1)
        self.assertGreater(self.driver.total_earnings, 0)

    def test_customer_can_cancel_requested_ride(self):
        self.client.force_authenticate(user=self.customer)
        book_res = self.client.post(
            reverse("ride-list-create"),
            {
                "ride_type": "BIKE_SAVER",
                "pickup_address": "HSR Layout",
                "pickup_latitude": 12.9121,
                "pickup_longitude": 77.6446,
                "drop_address": "BTM Layout",
                "drop_latitude": 12.9166,
                "drop_longitude": 77.6101,
            },
            format="json",
        )
        ride_id = book_res.data["id"]
        cancel_res = self.client.post(
            reverse("ride-cancel", args=[ride_id]),
            {"reason": "No longer needed"},
            format="json",
        )
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data["status"], Ride.STATUS_CANCELLED)
