"""Views for authentication and user profile endpoints."""
import logging
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from users.serializers import (
    CustomerRegisterSerializer,
    LoginSerializer,
    UserProfileUpdateSerializer,
    UserSummarySerializer,
)

logger = logging.getLogger("quickride.users")


class CustomerRegisterView(APIView):
    """Register a new QuickRide customer account and issue JWT tokens."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = CustomerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        logger.info("Customer registered user_id=%s username=%s", user.id, user.username)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSummarySerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Authenticate Customer, Driver, or Admin accounts and issue JWT tokens."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_data = serializer.validated_data["user"]
        logger.info("User logged in user_id=%s role=%s", user_data["id"], user_data["role"])
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Stateless JWT logout confirmation endpoint."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        logger.info("User logged out user_id=%s", request.user.id)
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class UserProfileView(APIView):
    """Retrieve or update the currently authenticated user's profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSummarySerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def patch(self, request):
        serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("User profile updated user_id=%s", request.user.id)
        return Response(serializer.data, status=status.HTTP_200_OK)
