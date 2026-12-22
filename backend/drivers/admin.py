from django.contrib import admin

from drivers.models import DriverProfile, Vehicle


@admin.register(DriverProfile)
class DriverProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "license_number", "approval_status", "is_online", "total_rides", "total_earnings")
    list_filter = ("approval_status", "is_online")


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ("driver", "vehicle_type", "make", "model", "registration_number")
