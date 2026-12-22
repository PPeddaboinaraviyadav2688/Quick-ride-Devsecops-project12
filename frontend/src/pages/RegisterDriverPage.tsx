import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { RideType } from "../types";

export function RegisterDriverPage() {
  const [form, setForm] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    license_number: "",
    vehicle_type: "BIKE_STANDARD" as RideType,
    make: "",
    model: "",
    registration_number: "",
    color: "Yellow",
    helmet_available: true,
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await authApi.registerDriver(form);
      setSession(res.access, res.refresh, res.user);
      navigate("/driver/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Driver registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="qr-auth-shell">
      <div className="qr-auth-card" style={{ maxWidth: 620 }}>
        <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.5rem" }}>Become a QuickRide Captain</h1>
        <p style={{ margin: "0 0 1.25rem", color: "#6b7280", fontSize: "0.9rem" }}>
          Register your profile and bike details. Accounts go live after admin approval.
        </p>

        {error && (
          <div className="qr-alert qr-alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-first-name">First Name</label>
              <input
                id="drv-first-name"
                className="qr-input"
                value={form.first_name}
                onChange={(e) => updateField("first_name", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-last-name">Last Name</label>
              <input
                id="drv-last-name"
                className="qr-input"
                value={form.last_name}
                onChange={(e) => updateField("last_name", e.target.value)}
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-username">Username</label>
              <input
                id="drv-username"
                className="qr-input"
                value={form.username}
                onChange={(e) => updateField("username", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-phone">Phone Number</label>
              <input
                id="drv-phone"
                className="qr-input"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+919876543210"
                required
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-email">Email</label>
              <input
                id="drv-email"
                className="qr-input"
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-license">Driving License Number</label>
              <input
                id="drv-license"
                className="qr-input"
                value={form.license_number}
                onChange={(e) => updateField("license_number", e.target.value)}
                placeholder="KA01-20230012345"
                required
              />
            </div>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid #e5e7eb", margin: "0.75rem 0 1rem" }} />

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-vehicle-type">Bike Tier</label>
              <select
                id="drv-vehicle-type"
                className="qr-select"
                value={form.vehicle_type}
                onChange={(e) => updateField("vehicle_type", e.target.value as RideType)}
              >
                <option value="BIKE_STANDARD">QuickBike</option>
                <option value="BIKE_SAVER">QuickBike Saver</option>
                <option value="BIKE_EXPRESS">QuickBike Express</option>
              </select>
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-reg">Vehicle Plate Number</label>
              <input
                id="drv-reg"
                className="qr-input"
                value={form.registration_number}
                onChange={(e) => updateField("registration_number", e.target.value)}
                placeholder="KA01AB1234"
                required
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-make">Bike Make</label>
              <input
                id="drv-make"
                className="qr-input"
                value={form.make}
                onChange={(e) => updateField("make", e.target.value)}
                placeholder="Hero / Honda / TVS"
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-model">Bike Model</label>
              <input
                id="drv-model"
                className="qr-input"
                value={form.model}
                onChange={(e) => updateField("model", e.target.value)}
                placeholder="Splendor+ / Activa 6G"
                required
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-password">Password</label>
              <input
                id="drv-password"
                className="qr-input"
                type="password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                minLength={8}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="drv-confirm-password">Confirm Password</label>
              <input
                id="drv-confirm-password"
                className="qr-input"
                type="password"
                value={form.confirm_password}
                onChange={(e) => updateField("confirm_password", e.target.value)}
                minLength={8}
                required
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="qr-btn qr-btn-dark qr-btn-block">
            {submitting ? "Submitting Application..." : "Register as Driver"}
          </button>
        </form>

        <div style={{ marginTop: "1rem", fontSize: "0.88rem", textAlign: "center", color: "#4b5563" }}>
          Already registered?{" "}
          <Link to="/login?role=DRIVER" style={{ fontWeight: 700, textDecoration: "underline" }}>
            Driver Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
