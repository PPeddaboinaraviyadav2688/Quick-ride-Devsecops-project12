"""Safe idempotent seed command for local development and demo data."""
import os
from decimal import Decimal
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from drivers.models import DriverProfile, Vehicle
from payments.models import Payment
from rides.models import FareConfig, Ride
from rides.services import compute_fare_for_config, ensure_default_fare_configs, estimate_route_metrics
from users.models import User


class Command(BaseCommand):
    help = (
        "Seed sample customers, drivers, admin account, fare configs, and sample rides "
        "for local development. Requires SEED_DEFAULT_PASSWORD env var or --password."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            type=str,
            help="Password for seeded local demo accounts (overrides SEED_DEFAULT_PASSWORD env var).",
        )

    def handle(self, *args, **options):
        seed_password = (options.get("password") or os.environ.get("SEED_DEFAULT_PASSWORD", "")).strip()
        if not seed_password or seed_password == "replace-with-local-demo-password":
            raise CommandError(
                "No seed password provided. Set SEED_DEFAULT_PASSWORD in your local .env "
                "or pass --password <your-local-dev-password>."
            )

        if len(seed_password) < 8:
            raise CommandError("Seed password must be at least 8 characters long.")

        with transaction.atomic():
            ensure_default_fare_configs()

            admin_user, created = User.objects.get_or_create(
                username="admin_quickride",
                defaults={
                    "email": "admin@quickride.local",
                    "first_name": "QuickRide",
                    "last_name": "Admin",
                    "phone": "+919000000001",
                    "role": User.ROLE_ADMIN,
                    "is_staff": True,
                    "is_superuser": True,
                },
            )
            if created:
                admin_user.set_password(seed_password)
                admin_user.save()

            customer_specs = [
                {
                    "username": "aarav_customer",
                    "email": "aarav@quickride.local",
                    "first_name": "Aarav",
                    "last_name": "Sharma",
                    "phone": "+919000000101",
                    "emergency_contact": "+919000000901",
                    "saved_home_address": "12th Main Rd, Indiranagar, Bengaluru",
                    "saved_work_address": "MG Road Metro Station, Bengaluru",
                },
                {
                    "username": "priya_customer",
                    "email": "priya@quickride.local",
                    "first_name": "Priya",
                    "last_name": "Nair",
                    "phone": "+919000000102",
                    "emergency_contact": "+919000000902",
                    "saved_home_address": "Koramangala 4th Block, Bengaluru",
                    "saved_work_address": "Cubbon Park, Bengaluru",
                },
            ]

            customers = []
            for spec in customer_specs:
                user, was_created = User.objects.get_or_create(
                    username=spec["username"],
                    defaults={**spec, "role": User.ROLE_CUSTOMER},
                )
                if was_created:
                    user.set_password(seed_password)
                    user.save()
                customers.append(user)

            driver_specs = [
                {
                    "username": "vikram_driver",
                    "email": "vikram.driver@quickride.local",
                    "first_name": "Vikram",
                    "last_name": "Rao",
                    "phone": "+919000000201",
                    "license_number": "KA01-20210045123",
                    "approval_status": DriverProfile.STATUS_APPROVED,
                    "is_online": True,
                    "lat": 12.9784,
                    "lng": 77.6408,
                    "vehicle_type": Vehicle.TYPE_STANDARD,
                    "make": "Hero",
                    "model": "Splendor Plus",
                    "registration_number": "KA01AB4521",
                    "color": "Yellow Black",
                },
                {
                    "username": "rohan_driver",
                    "email": "rohan.driver@quickride.local",
                    "first_name": "Rohan",
                    "last_name": "Verma",
                    "phone": "+919000000202",
                    "license_number": "KA03-20200078234",
                    "approval_status": DriverProfile.STATUS_APPROVED,
                    "is_online": True,
                    "lat": 12.9352,
                    "lng": 77.6245,
                    "vehicle_type": Vehicle.TYPE_EXPRESS,
                    "make": "TVS",
                    "model": "Apache RTR 160",
                    "registration_number": "KA03XY8890",
                    "color": "Racing Red",
                },
                {
                    "username": "sneha_driver",
                    "email": "sneha.driver@quickride.local",
                    "first_name": "Sneha",
                    "last_name": "Patel",
                    "phone": "+919000000203",
                    "license_number": "KA05-20220019876",
                    "approval_status": DriverProfile.STATUS_PENDING,
                    "is_online": False,
                    "lat": 12.9611,
                    "lng": 77.6387,
                    "vehicle_type": Vehicle.TYPE_SAVER,
                    "make": "Honda",
                    "model": "Activa 6G",
                    "registration_number": "KA05MN3312",
                    "color": "Pearl White",
                },
            ]

            drivers = []
            for d in driver_specs:
                user, was_created = User.objects.get_or_create(
                    username=d["username"],
                    defaults={
                        "email": d["email"],
                        "first_name": d["first_name"],
                        "last_name": d["last_name"],
                        "phone": d["phone"],
                        "role": User.ROLE_DRIVER,
                    },
                )
                if was_created:
                    user.set_password(seed_password)
                    user.save()

                profile, _ = DriverProfile.objects.get_or_create(
                    user=user,
                    defaults={
                        "license_number": d["license_number"],
                        "approval_status": d["approval_status"],
                        "is_online": d["is_online"],
                        "current_latitude": d["lat"],
                        "current_longitude": d["lng"],
                        "last_location_update": timezone.now(),
                    },
                )
                Vehicle.objects.get_or_create(
                    driver=profile,
                    defaults={
                        "vehicle_type": d["vehicle_type"],
                        "make": d["make"],
                        "model": d["model"],
                        "registration_number": d["registration_number"],
                        "color": d["color"],
                        "helmet_available": True,
                    },
                )
                drivers.append(profile)

            if not Ride.objects.exists():
                std_cfg = FareConfig.objects.get(ride_type=FareConfig.TYPE_STANDARD)
                dist_km, dur_min = estimate_route_metrics(12.9784, 77.6408, 12.9756, 77.6066)
                fare = compute_fare_for_config(std_cfg, dist_km, dur_min)
                now = timezone.now()

                completed_ride = Ride.objects.create(
                    customer=customers[0],
                    driver=drivers[0],
                    ride_type=FareConfig.TYPE_STANDARD,
                    pickup_address="12th Main Rd, Indiranagar, Bengaluru",
                    pickup_latitude=12.9784,
                    pickup_longitude=77.6408,
                    drop_address="MG Road Metro Station, Bengaluru",
                    drop_latitude=12.9756,
                    drop_longitude=77.6066,
                    estimated_distance_km=dist_km,
                    estimated_duration_min=dur_min,
                    estimated_fare=fare,
                    final_fare=fare,
                    status=Ride.STATUS_COMPLETED,
                    driver_latitude=12.9756,
                    driver_longitude=77.6066,
                    payment_status=Ride.PAYMENT_PAID,
                    accepted_at=now,
                    started_at=now,
                    completed_at=now,
                )
                drivers[0].total_rides = 1
                drivers[0].total_earnings = fare
                drivers[0].save(update_fields=["total_rides", "total_earnings"])

                Payment.objects.create(
                    ride=completed_ride,
                    customer=customers[0],
                    amount=fare,
                    method=Payment.METHOD_UPI,
                    status=Payment.STATUS_SUCCESS,
                )

                # Create one cancelled sample ride for history variety
                dist2, dur2 = estimate_route_metrics(12.9352, 77.6245, 12.9763, 77.5929)
                fare2 = compute_fare_for_config(std_cfg, dist2, dur2)
                Ride.objects.create(
                    customer=customers[1],
                    ride_type=FareConfig.TYPE_SAVER,
                    pickup_address="Koramangala 4th Block, Bengaluru",
                    pickup_latitude=12.9352,
                    pickup_longitude=77.6245,
                    drop_address="Cubbon Park, Bengaluru",
                    drop_latitude=12.9763,
                    drop_longitude=77.5929,
                    estimated_distance_km=dist2,
                    estimated_duration_min=dur2,
                    estimated_fare=fare2,
                    status=Ride.STATUS_CANCELLED,
                    cancellation_reason="Change of plans",
                    cancelled_by=User.ROLE_CUSTOMER,
                    cancelled_at=now,
                )

        self.stdout.write(
            self.style.SUCCESS(
                "QuickRide local seed completed: admin_quickride, aarav_customer, priya_customer, "
                "vikram_driver (approved), rohan_driver (approved), sneha_driver (pending)."
            )
        )
