"""URL routing for QuickRide admin management endpoints."""
from django.urls import path

from admin_panel.views import (
    AdminBookingsListView,
    AdminCustomerListView,
    AdminCustomerStatusView,
    AdminDriverApprovalView,
    AdminDriverAvailabilityView,
    AdminDriverListView,
    AdminFareListView,
    AdminFareUpdateView,
    AdminReportsView,
)

urlpatterns = [
    path("customers/", AdminCustomerListView.as_view(), name="admin-customers"),
    path("customers/<int:user_id>/status/", AdminCustomerStatusView.as_view(), name="admin-customer-status"),
    path("drivers/", AdminDriverListView.as_view(), name="admin-drivers"),
    path("drivers/<int:driver_id>/approval/", AdminDriverApprovalView.as_view(), name="admin-driver-approval"),
    path("drivers/availability/", AdminDriverAvailabilityView.as_view(), name="admin-driver-availability"),
    path("bookings/", AdminBookingsListView.as_view(), name="admin-bookings"),
    path("fares/", AdminFareListView.as_view(), name="admin-fares"),
    path("fares/<int:fare_id>/", AdminFareUpdateView.as_view(), name="admin-fare-update"),
    path("reports/", AdminReportsView.as_view(), name="admin-reports"),
]
