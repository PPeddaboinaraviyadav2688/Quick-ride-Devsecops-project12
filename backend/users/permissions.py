"""Role-based DRF permission classes for QuickRide."""
from rest_framework.permissions import BasePermission

from users.models import User


class IsCustomer(BasePermission):
    """Allow access only to authenticated users with the CUSTOMER role."""

    message = "Customer account permissions are required for this action."

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and request.user.role == User.ROLE_CUSTOMER
        )


class IsDriver(BasePermission):
    """Allow access only to authenticated users with the DRIVER role."""

    message = "Driver account permissions are required for this action."

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and request.user.role == User.ROLE_DRIVER
        )


class IsAdminRole(BasePermission):
    """Allow access only to authenticated Admin users or Django superusers."""

    message = "Administrator permissions are required for this action."

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and (request.user.role == User.ROLE_ADMIN or request.user.is_superuser)
        )
