# QuickRide REST API Documentation

Base URL (local): `http://127.0.0.1:8000/api`

All authenticated endpoints expect:
```http
Authorization: Bearer <access_token>
```

Error responses follow a consistent envelope:
```json
{
  "error": "Human-readable error summary",
  "status_code": 400,
  "details": {}
}
```

---

## 1. Health Check

### `GET /api/health/`
- **Auth:** Public
- **Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "quickride-api",
  "database": "connected",
  "timestamp": "2026-12-12T15:30:00+00:00"
}
```

---

## 2. Authentication & User Profile (`users`)

### `POST /api/auth/register/`
Registers a new Customer account and returns JWT tokens.
- **Body:** `username`, `email`, `password`, `confirm_password`, `first_name`, `last_name`, `phone`, `emergency_contact` (optional)
- **Response `201 Created`:** `{ "access": "...", "refresh": "...", "user": { ... } }`

### `POST /api/auth/login/`
Authenticates Customer, Driver, or Admin by `username` or `email`.
- **Body:**
```json
{
  "identifier": "aarav_customer",
  "password": "<password>",
  "expected_role": "CUSTOMER"
}
```
- **Response `200 OK`:** `{ "access": "...", "refresh": "...", "user": { ... } }`

### `POST /api/auth/token/refresh/`
- **Body:** `{ "refresh": "<refresh_token>" }`

### `POST /api/auth/logout/`
- **Auth:** Authenticated

### `GET, PATCH /api/users/profile/`
Retrieve or update `first_name`, `last_name`, `phone`, `emergency_contact`, `saved_home_address`, `saved_work_address`.

---

## 3. Driver Module (`drivers`)

### `POST /api/drivers/register/`
Atomically registers a Driver user, `DriverProfile` (`PENDING`), and `Vehicle`.
- **Body:** `username`, `email`, `password`, `confirm_password`, `first_name`, `last_name`, `phone`, `license_number`, `vehicle_type` (`BIKE_SAVER` | `BIKE_STANDARD` | `BIKE_EXPRESS`), `make`, `model`, `registration_number`, `color`, `helmet_available`

### `GET, PATCH /api/drivers/profile/`
Retrieve or update driver profile (Driver role).

### `PATCH /api/drivers/vehicle/`
Update vehicle details (`vehicle_type`, `make`, `model`, `registration_number`, `color`, `helmet_available`).

### `POST /api/drivers/availability/`
Toggle `is_online` (requires `approval_status == "APPROVED"`).
- **Body:** `{ "is_online": true, "latitude": 12.9716, "longitude": 77.5946 }`

### `POST /api/drivers/location/`
Update driver's live/simulated GPS coordinates (`latitude`, `longitude`). Also syncs active rides.

### `GET /api/drivers/requests/`
Returns `REQUESTED` rides available to accept (online approved drivers only).

### `GET /api/drivers/rides/`
Returns rides assigned to or completed by the authenticated driver. Optional `?status=...`.

### `GET /api/drivers/earnings/`
Returns `total_earnings`, `today_earnings`, `total_completed_rides`, `rating`, and `recent_rides`.

### `GET /api/drivers/nearby/`
Returns online approved drivers with coordinates for customer map visualization.

---

## 4. Ride Management (`rides`)

### `GET /api/rides/fare-options/`
Lists active bike tiers and pricing configuration.

### `POST /api/rides/estimate/`
Calculates estimated distance (km), duration (min), and fare for all active bike tiers.
- **Body:**
```json
{
  "pickup_latitude": 12.9784,
  "pickup_longitude": 77.6408,
  "drop_latitude": 12.9756,
  "drop_longitude": 77.6066
}
```

### `POST /api/rides/`
Creates a new ride booking for the authenticated customer (prevents overlapping active rides).
- **Body:** `ride_type`, `pickup_address`, `pickup_latitude`, `pickup_longitude`, `drop_address`, `drop_latitude`, `drop_longitude`
- **Response `201 Created`:** Ride object including 4-digit `ride_pin`.

### `GET /api/rides/`
Lists customer or driver's ride history. Optional `?status=...`.

### `GET /api/rides/active/`
Returns `{ "active_ride": { ... } | null }`.

### `GET /api/rides/<ride_id>/`
Retrieve ride details.

### `POST /api/rides/<ride_id>/cancel/`
Cancels a ride before `IN_PROGRESS`.
- **Body:** `{ "reason": "Change of plans" }`

### `POST /api/rides/<ride_id>/accept/`
Online approved driver atomically accepts a `REQUESTED` ride.

### `POST /api/rides/<ride_id>/reject/`
Online driver declines a `REQUESTED` ride so it no longer appears in their request feed.

### `POST /api/rides/<ride_id>/status/`
Assigned driver updates ride status:
- `{ "status": "DRIVER_ARRIVING" }`
- `{ "status": "IN_PROGRESS", "ride_pin": "1234" }` (verifies customer 4-digit PIN)
- `{ "status": "COMPLETED" }` (finalizes fare and credits driver stats)

### `POST /api/rides/<ride_id>/simulate-step/`
Advances simulated driver location one step toward pickup or destination.

---

## 5. Simulated Payments (`payments`)

### `POST /api/payments/simulate/`
Customer pays for a `COMPLETED` unpaid ride (simulated only, no real gateway).
- **Body:** `{ "ride_id": 1, "method": "UPI_SIM" }` (`UPI_SIM` | `CASH` | `CARD_SIM` | `WALLET_SIM`)

### `GET /api/payments/history/`
Lists customer's simulated payment receipts.

### `GET /api/payments/ride/<ride_id>/`
Retrieves payment receipt for a ride.

---

## 6. Admin Management (`admin_panel`)

All endpoints require `ADMIN` role.

- `GET /api/admin-panel/customers/?search=...` — List/search customers with ride counts
- `PATCH /api/admin-panel/customers/<user_id>/status/` — `{ "is_active": false }`
- `GET /api/admin-panel/drivers/?approval_status=...&is_online=...` — List/filter drivers
- `POST /api/admin-panel/drivers/<driver_id>/approval/` — `{ "approval_status": "APPROVED" | "REJECTED", "rejection_reason": "..." }`
- `GET /api/admin-panel/drivers/availability/` — Live driver availability summary & coordinates
- `GET /api/admin-panel/bookings/?status=...&search=...` — List/filter all bookings
- `GET /api/admin-panel/fares/` — List fare configurations
- `PATCH /api/admin-panel/fares/<fare_id>/` — Update fare rates, surge multiplier, or active flag
- `GET /api/admin-panel/reports/` — Aggregate booking counts, revenue, and 7-day daily trend
