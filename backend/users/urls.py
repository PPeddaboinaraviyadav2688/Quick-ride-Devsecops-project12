"""URL routes for authentication and user profiles."""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from users.views import CustomerRegisterView, LoginView, LogoutView, UserProfileView

urlpatterns = [
    path("auth/register/", CustomerRegisterView.as_view(), name="customer-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("users/profile/", UserProfileView.as_view(), name="user-profile"),
]
