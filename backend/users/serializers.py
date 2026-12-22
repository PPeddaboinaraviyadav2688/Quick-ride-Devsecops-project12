"""Serializers for user registration, authentication, and profile management."""
import re
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from users.models import User


def normalize_phone(value: str) -> str:
    """Validate and normalize phone numbers to compact international/local form."""
    cleaned = re.sub(r"[\s\-()]+", "", value.strip())
    if not re.match(r"^\+?\d{7,15}$", cleaned):
        raise serializers.ValidationError("Enter a valid phone number containing 7 to 15 digits.")
    return cleaned

    """Public/authenticated user payload returned with auth tokens and profiles."""
class UserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    role = serializers.SerializerMethodField()

    def get_role(self, obj):
        if obj.is_superuser:
            return User.ROLE_ADMIN
        return obj.role

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "role",
            "emergency_contact",
            "saved_home_address",
            "saved_work_address",
            "is_active",
            "created_at",
        )
        read_only_fields = ("id", "username", "email", "role", "is_active", "created_at")


class CustomerRegisterSerializer(serializers.ModelSerializer):
    """Registers a new customer account with validated password and contact details."""

    password = serializers.CharField(write_only=True, min_length=8, style={"input_type": "password"})
    confirm_password = serializers.CharField(write_only=True, style={"input_type": "password"})

    class Meta:
        model = User
        fields = (
            "username",
            "email",
            "password",
            "confirm_password",
            "first_name",
            "last_name",
            "phone",
            "emergency_contact",
        )

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_phone(self, value: str) -> str:
        cleaned = normalize_phone(value)
        if User.objects.filter(phone=cleaned).exists():
            raise serializers.ValidationError("An account with this phone number already exists.")
        return cleaned

    def validate_emergency_contact(self, value: str) -> str:
        if not value or not value.strip():
            return ""
        return normalize_phone(value)

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")
        user = User(
            role=User.ROLE_CUSTOMER,
            **validated_data,
        )
        user.set_password(password)
        user.save()
        return user


class LoginSerializer(serializers.Serializer):
    """Authenticates a user by username or email and returns JWT tokens + user data."""

    identifier = serializers.CharField(required=True)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})
    expected_role = serializers.ChoiceField(
        choices=User.ROLE_CHOICES,
        required=False,
        allow_blank=True,
    )

    def validate(self, attrs):
        identifier = attrs.get("identifier", "").strip()
        password = attrs.get("password", "")
        expected_role = attrs.get("expected_role")

        user_obj = User.objects.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier)
        ).first()

        if not user_obj:
            raise serializers.ValidationError("Invalid credentials.")

        user = authenticate(username=user_obj.username, password=password)
        if user is None:
            raise serializers.ValidationError("Invalid credentials.")

        if not user.is_active:
            raise serializers.ValidationError("This account has been deactivated. Contact support.")

        if expected_role and user.role != expected_role:
            if not (expected_role == User.ROLE_ADMIN and user.is_superuser):
                raise serializers.ValidationError(
                    f"This account is registered as {user.role.title()}, not {expected_role.title()}."
                )

        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSummarySerializer(user).data,
        }


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    """Updates editable profile fields for an authenticated user."""

    full_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "role",
            "emergency_contact",
            "saved_home_address",
            "saved_work_address",
            "created_at",
        )
        read_only_fields = ("id", "username", "email", "role", "created_at")

    def validate_phone(self, value: str) -> str:
        cleaned = normalize_phone(value)
        qs = User.objects.filter(phone=cleaned)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Another account already uses this phone number.")
        return cleaned

    def validate_emergency_contact(self, value: str) -> str:
        if not value or not value.strip():
            return ""
        return normalize_phone(value)
