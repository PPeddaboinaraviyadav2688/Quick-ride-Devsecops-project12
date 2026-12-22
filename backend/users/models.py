"""User model supporting Customer, Driver, and Admin roles."""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user model with role-based access and commuter profile fields."""

    ROLE_CUSTOMER = "CUSTOMER"
    ROLE_DRIVER = "DRIVER"
    ROLE_ADMIN = "ADMIN"

    ROLE_CHOICES = (
        (ROLE_CUSTOMER, "Customer"),
        (ROLE_DRIVER, "Driver"),
        (ROLE_ADMIN, "Admin"),
    )

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CUSTOMER, db_index=True)
    phone = models.CharField(max_length=20, unique=True)
    emergency_contact = models.CharField(max_length=20, blank=True, default="")
    saved_home_address = models.CharField(max_length=255, blank=True, default="")
    saved_work_address = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.username} ({self.role})"

    @property
    def full_name(self) -> str:
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.username
