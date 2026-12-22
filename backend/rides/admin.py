from django.contrib import admin

from rides.models import FareConfig, Ride


@admin.register(FareConfig)
class FareConfigAdmin(admin.ModelAdmin):
    list_display = ("ride_type", "display_name", "base_fare", "per_km_rate", "minimum_fare", "is_active")


@admin.register(Ride)
class RideAdmin(admin.ModelAdmin):
    list_display = ("booking_code", "customer", "driver", "status", "estimated_fare", "payment_status", "requested_at")
    list_filter = ("status", "payment_status", "ride_type")
