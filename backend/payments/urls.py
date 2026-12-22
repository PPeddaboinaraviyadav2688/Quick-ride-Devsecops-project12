"""URL routing for simulated payments."""
from django.urls import path

from payments.views import PaymentHistoryView, RidePaymentReceiptView, SimulatePaymentView

urlpatterns = [
    path("simulate/", SimulatePaymentView.as_view(), name="simulate-payment"),
    path("history/", PaymentHistoryView.as_view(), name="payment-history"),
    path("ride/<int:ride_id>/", RidePaymentReceiptView.as_view(), name="ride-payment-receipt"),
]
