from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from users.models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "email", "phone", "role", "is_active", "created_at")
    list_filter = ("role", "is_active")
    fieldsets = UserAdmin.fieldsets + (
        ("QuickRide Profile", {"fields": ("role", "phone", "emergency_contact", "saved_home_address", "saved_work_address")}),
    )
