"""Domain services for distance estimation, fare calculation, and location simulation."""
import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Tuple

from rides.models import FareConfig, Ride

DEFAULT_FARE_SPECS = [
    {
        "ride_type": FareConfig.TYPE_SAVER,
        "display_name": "QuickBike Saver",
        "description": "Budget-friendly bike ride with slightly wider pickup window.",
        "base_fare": Decimal("15.00"),
        "per_km_rate": Decimal("7.00"),
        "per_minute_rate": Decimal("0.75"),
        "minimum_fare": Decimal("25.00"),
        "surge_multiplier": Decimal("1.00"),
    },
    {
        "ride_type": FareConfig.TYPE_STANDARD,
        "display_name": "QuickBike",
        "description": "Fast everyday bike taxi through city traffic with complimentary helmet.",
        "base_fare": Decimal("20.00"),
        "per_km_rate": Decimal("9.00"),
        "per_minute_rate": Decimal("1.00"),
        "minimum_fare": Decimal("30.00"),
        "surge_multiplier": Decimal("1.00"),
    },
    {
        "ride_type": FareConfig.TYPE_EXPRESS,
        "display_name": "QuickBike Express",
        "description": "Priority captain dispatch for urgent commutes.",
        "base_fare": Decimal("28.00"),
        "per_km_rate": Decimal("11.50"),
        "per_minute_rate": Decimal("1.25"),
        "minimum_fare": Decimal("40.00"),
        "surge_multiplier": Decimal("1.00"),
    },
]


def ensure_default_fare_configs() -> None:
    """Populate default FareConfig rows if none exist yet."""
    if FareConfig.objects.exists():
        return
    for spec in DEFAULT_FARE_SPECS:
        FareConfig.objects.get_or_create(ride_type=spec["ride_type"], defaults=spec)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two coordinates."""
    earth_radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return earth_radius_km * c


def estimate_route_metrics(
    pickup_lat: float,
    pickup_lng: float,
    drop_lat: float,
    drop_lng: float,
) -> Tuple[Decimal, int]:
    """
    Estimate road distance (km) and bike travel duration (minutes).
    Applies a 1.25x urban road curvature factor over straight-line distance.
    """
    straight_km = haversine_km(pickup_lat, pickup_lng, drop_lat, drop_lng)
    road_km = max(0.5, round(straight_km * 1.25, 2))
    # Average urban bike speed ~24 km/h (~2.5 min/km), minimum 3 mins
    duration_min = max(3, int(math.ceil((road_km / 24.0) * 60.0)))
    return Decimal(str(road_km)).quantize(Decimal("0.01")), duration_min


def compute_fare_for_config(
    config: FareConfig,
    distance_km: Decimal,
    duration_min: int,
) -> Decimal:
    """Compute rounded fare from FareConfig, distance, and duration."""
    raw = (
        config.base_fare
        + (distance_km * config.per_km_rate)
        + (Decimal(duration_min) * config.per_minute_rate)
    ) * config.surge_multiplier
    final = max(config.minimum_fare, raw)
    return final.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def build_fare_estimates(
    pickup_lat: float,
    pickup_lng: float,
    drop_lat: float,
    drop_lng: float,
) -> Dict:
    """Return distance, duration, and itemized fare options for all active bike tiers."""
    ensure_default_fare_configs()
    distance_km, duration_min = estimate_route_metrics(pickup_lat, pickup_lng, drop_lat, drop_lng)
    configs = FareConfig.objects.filter(is_active=True).order_by("minimum_fare")

    options: List[Dict] = []
    for cfg in configs:
        est_fare = compute_fare_for_config(cfg, distance_km, duration_min)
        options.append(
            {
                "ride_type": cfg.ride_type,
                "display_name": cfg.display_name,
                "description": cfg.description,
                "base_fare": str(cfg.base_fare),
                "per_km_rate": str(cfg.per_km_rate),
                "per_minute_rate": str(cfg.per_minute_rate),
                "minimum_fare": str(cfg.minimum_fare),
                "surge_multiplier": str(cfg.surge_multiplier),
                "estimated_fare": str(est_fare),
            }
        )

    return {
        "estimated_distance_km": str(distance_km),
        "estimated_duration_min": duration_min,
        "options": options,
    }


def advance_simulated_coordinate(
    current_lat: float,
    current_lng: float,
    target_lat: float,
    target_lng: float,
    step_fraction: float = 0.30,
) -> Tuple[float, float, float]:
    """
    Move simulated driver coordinate toward target by step_fraction.
    Returns (new_lat, new_lng, remaining_km).
    """
    remaining = haversine_km(current_lat, current_lng, target_lat, target_lng)
    if remaining <= 0.05:
        return target_lat, target_lng, 0.0

    new_lat = current_lat + (target_lat - current_lat) * step_fraction
    new_lng = current_lng + (target_lng - current_lng) * step_fraction
    new_remaining = haversine_km(new_lat, new_lng, target_lat, target_lng)
    return round(new_lat, 6), round(new_lng, 6), round(new_remaining, 2)


def get_simulation_target(ride: Ride) -> Tuple[float, float]:
    """Return target coordinates based on the ride's active phase."""
    if ride.status in (Ride.STATUS_ACCEPTED, Ride.STATUS_DRIVER_ARRIVING):
        return ride.pickup_latitude, ride.pickup_longitude
    return ride.drop_latitude, ride.drop_longitude
