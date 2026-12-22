<<<<<<< HEAD
# QuickRide — Bike Taxi Booking Application

QuickRide is a Rapido-style bike taxi booking platform built with **React + TypeScript + Vite** on the frontend, **Python + Django + Django REST Framework** on the backend, **PostgreSQL** as the primary relational database, and **OpenStreetMap + Leaflet** for interactive mapping and simulated live ride tracking.

---

## Project Structure

```text
quickride/
  backend/
    config/         # Django settings, URLs, health check, structured logging, error handler
    users/          # Custom User model, JWT auth, RBAC permissions, customer profile, seed_data
    drivers/        # DriverProfile, Vehicle, availability, location, requests, earnings
    rides/          # FareConfig, Ride lifecycle, Haversine fare estimation, location simulation
    payments/       # Simulated payment processing & receipts
    admin_panel/    # Admin customer/driver/booking/fare management & reports
    manage.py
    requirements.txt
  frontend/
    src/
      api/          # Typed REST client with JWT token refresh & error formatting
      components/   # Navbar, ProtectedRoute, RideMap (Leaflet), StatusBadge
      context/      # AuthContext
      pages/        # Home, Login, Register (Customer & Driver), Customer/Driver/Admin Dashboards
      test/         # Vitest + React Testing Library unit/UI tests
  docs/
    API.md          # Complete REST API reference
  .env.example
  .gitignore
  README.md
```

---

## Core Modules

1. **Customer Module**
   - Registration, login (username or email), JWT authentication, and profile management
   - Pickup & destination selection via OpenStreetMap Nominatim search, quick presets, or interactive map clicks
   - Upfront distance, ETA, and multi-tier fare estimation (`QuickBike Saver`, `QuickBike`, `QuickBike Express`)
   - Booking creation with a 4-digit Ride Start PIN
   - Live simulated captain tracking on Leaflet map, ride cancellation, ride history, and simulated payment checkout (`UPI_SIM`, `CASH`, `CARD_SIM`, `WALLET_SIM`)
2. **Driver (Captain) Module**
   - Driver + vehicle registration (starts in `PENDING` state until approved by Admin)
   - Online/offline availability toggle and live/simulated GPS coordinate updates
   - Incoming booking request feed with atomic accept / reject
   - Ride progression (`ACCEPTED` → `DRIVER_ARRIVING` → `IN_PROGRESS` with 4-digit PIN verification → `COMPLETED`)
   - Earnings dashboard (total, today's earnings, completed ride count) and ride history
3. **Admin Module**
   - Admin login and operations console
   - Driver account approval/rejection and live driver availability monitor
   - Customer account management (activate/deactivate)
   - All-bookings table with status filtering
   - Dynamic `FareConfig` editor (base fare, per-km rate, per-minute rate, minimum fare, surge multiplier)
   - Booking & revenue reports with 7-day trend

---

## Prerequisites

- **Python** 3.8+ (tested with Python 3.8.2)
- **Node.js** 18+ and **npm** 9+ (tested with Node 22.20.0 / npm 10.9.3)
- **PostgreSQL** 14+

---

## Local Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` at the repository root (`quickride/.env`) and update the placeholders with your local values:

```bash
cp .env.example .env
```

Set at minimum:
- `DJANGO_SECRET_KEY` — a long random string
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` — your PostgreSQL credentials
- `SEED_DEFAULT_PASSWORD` — a local development password (at least 8 characters) used only by the `seed_data` command

> **Quick Local Evaluation Without PostgreSQL:** For local experimentation when PostgreSQL is not installed, you can temporarily set `DB_ENGINE=django.db.backends.sqlite3` and `DB_NAME=db.sqlite3` in `.env`. PostgreSQL remains the default and recommended database.

### 2. Provision PostgreSQL Database

```sql
CREATE DATABASE quickride_db;
CREATE USER quickride_user WITH PASSWORD 'your-local-db-password';
ALTER ROLE quickride_user SET client_encoding TO 'utf8';
ALTER ROLE quickride_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE quickride_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE quickride_db TO quickride_user;
```

### 3. Backend Setup (Django + DRF)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data
python manage.py runserver 127.0.0.1:8000
```

You can also pass the seed password explicitly instead of setting `SEED_DEFAULT_PASSWORD` in `.env`:

```bash
python manage.py seed_data --password "YourLocalDevPassword123"
```

Verify the backend health endpoint:
```bash
curl http://127.0.0.1:8000/api/health/
```

### 4. Frontend Setup (React + Vite + TypeScript)

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Seeded Sample Accounts

After running `python manage.py seed_data`, these accounts exist in your local database (all use the password you supplied via `SEED_DEFAULT_PASSWORD` or `--password`):

| Role | Username | Email | Notes |
| --- | --- | --- | --- |
| Admin | `admin_quickride` | `admin@quickride.local` | Full Admin Console access |
| Customer | `aarav_customer` | `aarav@quickride.local` | Has 1 completed & paid sample ride |
| Customer | `priya_customer` | `priya@quickride.local` | Has 1 cancelled sample ride |
| Driver | `vikram_driver` | `vikram.driver@quickride.local` | Approved & Online (Indiranagar) |
| Driver | `rohan_driver` | `rohan.driver@quickride.local` | Approved & Online (Koramangala) |
| Driver | `sneha_driver` | `sneha.driver@quickride.local` | **Pending** admin approval |

---

## Running Tests

### Backend Unit & API Tests

```bash
cd backend
python manage.py test
```

### Frontend Unit & Component Tests

```bash
cd frontend
npm test
```

### Frontend Production Typecheck & Build

```bash
cd frontend
npm run build
```

---

## API Documentation

Full endpoint documentation with request/response payloads is available in [docs/API.md](docs/API.md).
=======
# Quick-ride-Devsecops-project12
QuickRide is a Rapido-like ride-booking application built using React, Django, and PostgreSQL. This project implements end-to-end DevSecOps using Docker, Jenkins, SonarQube, Trivy, AWS, Kubernetes, Prometheus, and Grafana to automate CI/CD, security scanning, cloud deployment, and monitoring.
>>>>>>> a7af8ece89fccb3f01e7508f8b2e76e12d384158
