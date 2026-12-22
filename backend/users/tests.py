"""Unit and API tests for users authentication, profile, and health check."""
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User


class UsersAuthAndProfileTests(APITestCase):
    def setUp(self):
        self.register_url = reverse("customer-register")
        self.login_url = reverse("auth-login")
        self.profile_url = reverse("user-profile")
        self.health_url = reverse("health-check")
        self.test_password = "TestUserPass!2026"

    def test_health_check_returns_ok(self):
        res = self.client.get(self.health_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "ok")
        self.assertEqual(res.data["database"], "connected")

    def test_customer_registration_and_login_by_email(self):
        payload = {
            "username": "kiran_user",
            "email": "kiran@example.com",
            "password": self.test_password,
            "confirm_password": self.test_password,
            "first_name": "Kiran",
            "last_name": "Kumar",
            "phone": "+919876543210",
        }
        res = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", res.data)
        self.assertEqual(res.data["user"]["role"], User.ROLE_CUSTOMER)

        # Login with email
        login_res = self.client.post(
            self.login_url,
            {"identifier": "kiran@example.com", "password": self.test_password, "expected_role": "CUSTOMER"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_res.data)

        # Role mismatch rejected
        mismatch_res = self.client.post(
            self.login_url,
            {"identifier": "kiran_user", "password": self.test_password, "expected_role": "DRIVER"},
            format="json",
        )
        self.assertEqual(mismatch_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_retrieve_and_update(self):
        user = User.objects.create_user(
            username="meera_user",
            email="meera@example.com",
            password=self.test_password,
            phone="+919876500001",
            role=User.ROLE_CUSTOMER,
        )
        self.client.force_authenticate(user=user)
        res = self.client.patch(
            self.profile_url,
            {"saved_home_address": "HSR Layout, Bengaluru", "emergency_contact": "+919876500099"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["saved_home_address"], "HSR Layout, Bengaluru")
        self.assertEqual(res.data["emergency_contact"], "+919876500099")
