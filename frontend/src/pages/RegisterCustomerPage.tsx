import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function RegisterCustomerPage() {
  const [form, setForm] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    emergency_contact: "",
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await authApi.registerCustomer(form);
      setSession(res.access, res.refresh, res.user);
      navigate("/customer/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="qr-auth-shell">
      <div className="qr-auth-card" style={{ maxWidth: 540 }}>
        <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.5rem" }}>Create Customer Account</h1>
        <p style={{ margin: "0 0 1.25rem", color: "#6b7280", fontSize: "0.9rem" }}>
          Book fast bike rides across the city in seconds.
        </p>

        {error && (
          <div className="qr-alert qr-alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-first-name">First Name</label>
              <input
                id="cust-first-name"
                className="qr-input"
                value={form.first_name}
                onChange={(e) => updateField("first_name", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-last-name">Last Name</label>
              <input
                id="cust-last-name"
                className="qr-input"
                value={form.last_name}
                onChange={(e) => updateField("last_name", e.target.value)}
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-username">Username</label>
              <input
                id="cust-username"
                className="qr-input"
                value={form.username}
                onChange={(e) => updateField("username", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-phone">Phone Number</label>
              <input
                id="cust-phone"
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
              <label className="qr-label" htmlFor="cust-email">Email Address</label>
              <input
                id="cust-email"
                className="qr-input"
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-emergency">Emergency Contact (Optional)</label>
              <input
                id="cust-emergency"
                className="qr-input"
                value={form.emergency_contact}
                onChange={(e) => updateField("emergency_contact", e.target.value)}
                placeholder="+919876500000"
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-password">Password</label>
              <input
                id="cust-password"
                className="qr-input"
                type="password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                minLength={8}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="cust-confirm-password">Confirm Password</label>
              <input
                id="cust-confirm-password"
                className="qr-input"
                type="password"
                value={form.confirm_password}
                onChange={(e) => updateField("confirm_password", e.target.value)}
                minLength={8}
                required
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="qr-btn qr-btn-primary qr-btn-block">
            {submitting ? "Creating Account..." : "Register & Start Riding"}
          </button>
        </form>

        <div style={{ marginTop: "1rem", fontSize: "0.88rem", textAlign: "center", color: "#4b5563" }}>
          Already registered?{" "}
          <Link to="/login" style={{ fontWeight: 700, textDecoration: "underline" }}>
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
}
