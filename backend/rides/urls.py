"""URL routing for ride estimation, booking, tracking, and driver actions."""
from django.urls import path

from rides.views import (
    ActiveRideView,
    FareEstimateView,
    FareOptionsView,
    RideAcceptView,
    RideCancelView,
    RideDetailView,
    RideListCreateView,
    RideRejectView,
    RideSimulateLocationStepView,
    RideStatusUpdateView,
)

urlpatterns = [
    path("fare-options/", FareOptionsView.as_view(), name="fare-options"),
    path("estimate/", FareEstimateView.as_view(), name="fare-estimate"),
    path("active/", ActiveRideView.as_view(), name="active-ride"),
    path("", RideListCreateView.as_view(), name="ride-list-create"),
    path("<int:ride_id>/", RideDetailView.as_view(), name="ride-detail"),
    path("<int:ride_id>/cancel/", RideCancelView.as_view(), name="ride-cancel"),
    path("<int:ride_id>/accept/", RideAcceptView.as_view(), name="ride-accept"),
    path("<int:ride_id>/reject/", RideRejectView.as_view(), name="ride-reject"),
    path("<int:ride_id>/status/", RideStatusUpdateView.as_view(), name="ride-status"),
    path("<int:ride_id>/simulate-step/", RideSimulateLocationStepView.as_view(), name="ride-simulate-step"),
]
