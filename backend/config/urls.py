"""Root URL routing for QuickRide API."""
from django.contrib import admin
from django.urls import include, path

from config.health import HealthCheckView

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="health-check"),
    path("api/", include("users.urls")),
    path("api/drivers/", include("drivers.urls")),
    path("api/rides/", include("rides.urls")),
    path("api/payments/", include("payments.urls")),
    path("api/admin-panel/", include("admin_panel.urls")),
]
