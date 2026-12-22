from django.contrib import admin

from payments.models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("transaction_reference", "ride", "customer", "amount", "method", "status", "paid_at")
    list_filter = ("method", "status")
