"""URL routing for driver endpoints."""
from django.urls import path

from drivers.views import (
    DriverAvailabilityView,
    DriverEarningsView,
    DriverLocationView,
    DriverProfileView,
    DriverRegisterView,
    DriverRequestsView,
    DriverRidesView,
    DriverVehicleView,
    NearbyDriversView,
)

urlpatterns = [
    path("register/", DriverRegisterView.as_view(), name="driver-register"),
    path("profile/", DriverProfileView.as_view(), name="driver-profile"),
    path("vehicle/", DriverVehicleView.as_view(), name="driver-vehicle"),
    path("availability/", DriverAvailabilityView.as_view(), name="driver-availability"),
    path("location/", DriverLocationView.as_view(), name="driver-location"),
    path("requests/", DriverRequestsView.as_view(), name="driver-requests"),
    path("rides/", DriverRidesView.as_view(), name="driver-rides"),
    path("earnings/", DriverEarningsView.as_view(), name="driver-earnings"),
    path("nearby/", NearbyDriversView.as_view(), name="nearby-drivers"),
]
