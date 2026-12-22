import React, { useCallback, useEffect, useState } from "react";
import {
  Bike,
  Check,
  DollarSign,
  Navigation,
  Power,
  RefreshCw,
  X,
} from "lucide-react";
import { ApiError, driversApi, ridesApi } from "../api/client";
import { RideMap } from "../components/RideMap";
import { ApprovalBadge, RideStatusBadge } from "../components/StatusBadge";
import type { DriverEarnings, DriverProfile, Ride, RideType } from "../types";

export function DriverDashboardPage() {
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [requests, setRequests] = useState<Ride[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [tab, setTab] = useState<"console" | "earnings" | "vehicle">("console");
  const [pinInput, setPinInput] = useState("");
  const [vehicleForm, setVehicleForm] = useState({
    vehicle_type: "BIKE_STANDARD" as RideType,
    make: "",
    model: "",
    registration_number: "",
    color: "",
    helmet_available: true,
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [prof, activeRes, reqRes, ridesRes, earnRes] = await Promise.all([
        driversApi.getProfile(),
        ridesApi.getActiveRide(),
        driversApi.getRequests(),
        driversApi.getRides(),
        driversApi.getEarnings(),
      ]);
      setProfile(prof);
      setActiveRide(activeRes.active_ride);
      setRequests(reqRes.results);
      setRides(ridesRes.results);
      setEarnings(earnRes);
      if (prof.vehicle) {
        setVehicleForm({
          vehicle_type: prof.vehicle.vehicle_type,
          make: prof.vehicle.make,
          model: prof.vehicle.model,
          registration_number: prof.vehicle.registration_number,
          color: prof.vehicle.color,
          helmet_available: prof.vehicle.helmet_available,
        });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load driver console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll requests when online and idle
  useEffect(() => {
    if (!profile?.is_online || activeRide) return;
    const id = window.setInterval(() => {
      driversApi
        .getRequests()
        .then((res) => setRequests(res.results))
        .catch(() => {});
    }, 5000);
    return () => window.clearInterval(id);
  }, [profile?.is_online, activeRide]);

  const handleToggleOnline = async () => {
    if (!profile) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const updated = await driversApi.setAvailability(
        !profile.is_online,
        profile.current_latitude ?? 12.9716,
        profile.current_longitude ?? 77.5946
      );
      setProfile(updated);
      setNotice(updated.is_online ? "You are now ONLINE and receiving ride requests." : "You are now OFFLINE.");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update availability.");
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async (rideId: number) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const ride = await ridesApi.acceptRide(rideId);
      setActiveRide(ride);
      setNotice(`Accepted ride ${ride.booking_code}. Proceed to pickup!`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept ride.");
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (rideId: number) => {
    setError("");
    try {
      await ridesApi.rejectRide(rideId);
      setRequests((prev) => prev.filter((r) => r.id !== rideId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not decline ride.");
    }
  };

  const handleStatusUpdate = async (nextStatus: "DRIVER_ARRIVING" | "IN_PROGRESS" | "COMPLETED") => {
    if (!activeRide) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const updated = await ridesApi.updateRideStatus(activeRide.id, nextStatus, pinInput);
      if (updated.status === "COMPLETED") {
        setActiveRide(null);
        setPinInput("");
        setNotice(`Ride ${updated.booking_code} completed! Earned ₹${updated.final_fare}.`);
      } else {
        setActiveRide(updated);
        setNotice(`Ride updated to ${updated.status}.`);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update ride status.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateStep = async () => {
    if (!activeRide) return;
    setError("");
    try {
      const res = await ridesApi.simulateLocationStep(activeRide.id);
      setActiveRide(res.ride);
      setNotice(`Simulated GPS moved (${res.remaining_km} km from target).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Location simulation failed.");
    }
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await driversApi.updateVehicle(vehicleForm);
      setNotice("Vehicle details updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update vehicle.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="qr-container">Loading Captain Console...</div>;
  }

  return (
    <div className="qr-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.6rem" }}>Captain Console</h1>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginTop: "0.3rem" }}>
            <span style={{ color: "#6b7280", fontSize: "0.9rem" }}>
              {profile?.user.full_name} • License: {profile?.license_number}
            </span>
            {profile && <ApprovalBadge status={profile.approval_status} />}
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center" }}>
          <button
            type="button"
            disabled={busy || profile?.approval_status !== "APPROVED"}
            onClick={handleToggleOnline}
            className={`qr-btn ${profile?.is_online ? "qr-btn-success" : "qr-btn-dark"}`}
          >
            <Power size={16} />
            {profile?.is_online ? "ONLINE (Go Offline)" : "OFFLINE (Go Online)"}
          </button>
          <button type="button" onClick={loadAll} className="qr-btn qr-btn-outline qr-btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {profile?.approval_status === "PENDING" && (
        <div className="qr-alert qr-alert-warning">
          <span>
            Your driver account is <strong>PENDING</strong> admin approval. You can inspect your
            profile and vehicle, and go online once approved.
          </span>
        </div>
      )}
      {profile?.approval_status === "REJECTED" && (
        <div className="qr-alert qr-alert-error">
          <span>
            Application rejected{profile.rejection_reason ? `: ${profile.rejection_reason}` : "."}
          </span>
        </div>
      )}

      {error && <div className="qr-alert qr-alert-error">{error}</div>}
      {notice && <div className="qr-alert qr-alert-success">{notice}</div>}

      <div className="qr-grid-stats">
        <div className="qr-stat-card">
          <div className="qr-stat-label">Total Earnings</div>
          <div className="qr-stat-value">₹{earnings?.total_earnings || "0.00"}</div>
        </div>
        <div className="qr-stat-card">
          <div className="qr-stat-label">Today's Earnings</div>
          <div className="qr-stat-value">₹{earnings?.today_earnings || "0.00"}</div>
        </div>
        <div className="qr-stat-card">
          <div className="qr-stat-label">Completed Rides</div>
          <div className="qr-stat-value">{earnings?.total_completed_rides ?? 0}</div>
        </div>
        <div className="qr-stat-card">
          <div className="qr-stat-label">Captain Rating</div>
          <div className="qr-stat-value">{profile?.rating} ★</div>
        </div>
      </div>

      <div className="qr-tabs">
        <button
          type="button"
          className={`qr-tab ${tab === "console" ? "active" : ""}`}
          onClick={() => setTab("console")}
        >
          Dispatch & Active Ride
        </button>
        <button
          type="button"
          className={`qr-tab ${tab === "earnings" ? "active" : ""}`}
          onClick={() => setTab("earnings")}
        >
          Earnings & Ride History
        </button>
        <button
          type="button"
          className={`qr-tab ${tab === "vehicle" ? "active" : ""}`}
          onClick={() => setTab("vehicle")}
        >
          Vehicle Details
        </button>
      </div>

      {tab === "console" && (
        <div className="qr-grid-2">
          <div>
            {activeRide ? (
              <div className="qr-card qr-card-elevated">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <strong style={{ fontSize: "1.05rem" }}>{activeRide.booking_code}</strong>
                  <RideStatusBadge status={activeRide.status} />
                </div>

                <div style={{ fontSize: "0.9rem", display: "grid", gap: "0.45rem", marginBottom: "1rem" }}>
                  <div><strong>Customer:</strong> {activeRide.customer_name} ({activeRide.customer_phone})</div>
                  <div><strong>Pickup:</strong> {activeRide.pickup_address}</div>
                  <div><strong>Drop:</strong> {activeRide.drop_address}</div>
                  <div>
                    <strong>Distance:</strong> {activeRide.estimated_distance_km} km •{" "}
                    <strong>Fare:</strong> ₹{activeRide.estimated_fare}
                  </div>
                </div>

                <div style={{ display: "grid", gap: "0.65rem" }}>
                  <button
                    type="button"
                    onClick={handleSimulateStep}
                    className="qr-btn qr-btn-outline qr-btn-block"
                  >
                    <Navigation size={16} /> Simulate GPS Step
                  </button>

                  {activeRide.status === "ACCEPTED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusUpdate("DRIVER_ARRIVING")}
                      className="qr-btn qr-btn-dark qr-btn-block"
                    >
                      Mark Arriving at Pickup
                    </button>
                  )}

                  {["ACCEPTED", "DRIVER_ARRIVING"].includes(activeRide.status) && (
                    <div style={{ background: "#f8fafc", padding: "0.85rem", borderRadius: 10, border: "1px solid #e5e7eb" }}>
                      <label className="qr-label" htmlFor="ride-pin-input">
                        Enter Customer 4-Digit Start PIN
                      </label>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <input
                          id="ride-pin-input"
                          className="qr-input"
                          maxLength={4}
                          value={pinInput}
                          onChange={(e) => setPinInput(e.target.value)}
                          placeholder="e.g. 4821"
                        />
                        <button
                          type="button"
                          disabled={busy || pinInput.length !== 4}
                          onClick={() => handleStatusUpdate("IN_PROGRESS")}
                          className="qr-btn qr-btn-primary"
                        >
                          Start Ride
                        </button>
                      </div>
                    </div>
                  )}

                  {activeRide.status === "IN_PROGRESS" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusUpdate("COMPLETED")}
                      className="qr-btn qr-btn-success qr-btn-block"
                    >
                      Complete Ride & Collect ₹{activeRide.estimated_fare}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="qr-card">
                <h2 className="qr-card-title">
                  <Bike size={18} /> Incoming Ride Requests
                </h2>
                {!profile?.is_online ? (
                  <p style={{ color: "#6b7280" }}>
                    Switch your status to <strong>ONLINE</strong> to receive nearby customer bookings.
                  </p>
                ) : requests.length === 0 ? (
                  <p style={{ color: "#6b7280" }}>
                    No pending ride requests right now. Auto-refreshing every 5 seconds...
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: "0.85rem" }}>
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: "0.9rem" }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                          <strong>{req.booking_code}</strong>
                          <strong style={{ color: "#15803d" }}>₹{req.estimated_fare}</strong>
                        </div>
                        <div style={{ fontSize: "0.86rem", marginBottom: "0.25rem" }}>
                          <strong>Pickup:</strong> {req.pickup_address}
                        </div>
                        <div style={{ fontSize: "0.86rem", color: "#4b5563", marginBottom: "0.65rem" }}>
                          <strong>Drop:</strong> {req.drop_address} ({req.estimated_distance_km} km)
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAccept(req.id)}
                            className="qr-btn qr-btn-success qr-btn-sm"
                          >
                            <Check size={14} /> Accept
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReject(req.id)}
                            className="qr-btn qr-btn-outline qr-btn-sm"
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <RideMap
              pickup={
                activeRide
                  ? {
                      address: activeRide.pickup_address,
                      latitude: activeRide.pickup_latitude,
                      longitude: activeRide.pickup_longitude,
                    }
                  : null
              }
              drop={
                activeRide
                  ? {
                      address: activeRide.drop_address,
                      latitude: activeRide.drop_latitude,
                      longitude: activeRide.drop_longitude,
                    }
                  : null
              }
              driverPosition={
                activeRide && activeRide.driver_latitude && activeRide.driver_longitude
                  ? { latitude: activeRide.driver_latitude, longitude: activeRide.driver_longitude }
                  : profile?.current_latitude && profile?.current_longitude
                  ? { latitude: profile.current_latitude, longitude: profile.current_longitude }
                  : null
              }
            />
          </div>
        </div>
      )}

      {tab === "earnings" && (
        <div className="qr-card">
          <h2 className="qr-card-title">
            <DollarSign size={18} /> Driver Ride History & Earnings
          </h2>
          {rides.length === 0 ? (
            <p style={{ color: "#6b7280" }}>No rides handled yet.</p>
          ) : (
            <div className="qr-table-wrap">
              <table className="qr-table">
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Customer</th>
                    <th>Route</th>
                    <th>Distance</th>
                    <th>Fare</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rides.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.booking_code}</strong></td>
                      <td>{r.customer_name}</td>
                      <td>
                        <div style={{ fontSize: "0.84rem" }}>{r.pickup_address} → {r.drop_address}</div>
                      </td>
                      <td>{r.estimated_distance_km} km</td>
                      <td><strong>₹{r.final_fare || r.estimated_fare}</strong></td>
                      <td><RideStatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "vehicle" && (
        <div className="qr-card" style={{ maxWidth: 600 }}>
          <h2 className="qr-card-title">Vehicle Information</h2>
          <form onSubmit={handleSaveVehicle}>
            <div className="qr-form-row">
              <div className="qr-form-group">
                <label className="qr-label" htmlFor="veh-type">Bike Category</label>
                <select
                  id="veh-type"
                  className="qr-select"
                  value={vehicleForm.vehicle_type}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value as RideType })}
                >
                  <option value="BIKE_STANDARD">QuickBike</option>
                  <option value="BIKE_SAVER">QuickBike Saver</option>
                  <option value="BIKE_EXPRESS">QuickBike Express</option>
                </select>
              </div>
              <div className="qr-form-group">
                <label className="qr-label" htmlFor="veh-reg">Registration Number</label>
                <input
                  id="veh-reg"
                  className="qr-input"
                  value={vehicleForm.registration_number}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, registration_number: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="qr-form-row">
              <div className="qr-form-group">
                <label className="qr-label" htmlFor="veh-make">Make</label>
                <input
                  id="veh-make"
                  className="qr-input"
                  value={vehicleForm.make}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                  required
                />
              </div>
              <div className="qr-form-group">
                <label className="qr-label" htmlFor="veh-model">Model</label>
                <input
                  id="veh-model"
                  className="qr-input"
                  value={vehicleForm.model}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="qr-form-row">
              <div className="qr-form-group">
                <label className="qr-label" htmlFor="veh-color">Color</label>
                <input
                  id="veh-color"
                  className="qr-input"
                  value={vehicleForm.color}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                />
              </div>
              <div className="qr-form-group" style={{ display: "flex", alignItems: "center", gap: "0.5rem", paddingTop: "1.6rem" }}>
                <input
                  id="veh-helmet"
                  type="checkbox"
                  checked={vehicleForm.helmet_available}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, helmet_available: e.target.checked })}
                />
                <label htmlFor="veh-helmet" style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                  Passenger Helmet Available
                </label>
              </div>
            </div>
            <button type="submit" disabled={busy} className="qr-btn qr-btn-primary">
              {busy ? "Saving..." : "Update Vehicle"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
