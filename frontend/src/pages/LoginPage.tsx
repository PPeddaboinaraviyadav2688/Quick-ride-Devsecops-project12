import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError, authApi } from "../api/client";
import { roleHomePath } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types";

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get("role")?.toUpperCase() as UserRole) || "CUSTOMER";

  const [role, setRole] = useState<UserRole>(
    ["CUSTOMER", "DRIVER", "ADMIN"].includes(initialRole) ? initialRole : "CUSTOMER"
  );
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await authApi.login({
        identifier,
        password,
        expected_role: role,
      });
      setSession(res.access, res.refresh, res.user);
      navigate(roleHomePath(res.user.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to log in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="qr-auth-shell">
      <div className="qr-auth-card">
        <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.5rem" }}>Sign in to QuickRide</h1>
        <p style={{ margin: "0 0 1.25rem", color: "#6b7280", fontSize: "0.9rem" }}>
          Select your account portal and enter your credentials.
        </p>

        <div className="qr-tabs" role="tablist" aria-label="Account type">
          {(["CUSTOMER", "DRIVER", "ADMIN"] as UserRole[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={role === r}
              className={`qr-tab ${role === r ? "active" : ""}`}
              onClick={() => {
                setRole(r);
                setError("");
              }}
            >
              {r === "CUSTOMER" ? "Customer" : r === "DRIVER" ? "Driver" : "Admin"}
            </button>
          ))}
        </div>

        {error && (
          <div className="qr-alert qr-alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="qr-form-group">
            <label className="qr-label" htmlFor="login-identifier">
              Username or Email
            </label>
            <input
              id="login-identifier"
              className="qr-input"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. aarav_customer or aarav@quickride.local"
              required
            />
          </div>

          <div className="qr-form-group">
            <label className="qr-label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              className="qr-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="qr-btn qr-btn-primary qr-btn-block"
          >
            {submitting ? "Signing in..." : `Sign In as ${role.charAt(0) + role.slice(1).toLowerCase()}`}
          </button>
        </form>

        <div style={{ marginTop: "1.25rem", fontSize: "0.88rem", color: "#4b5563", textAlign: "center" }}>
          New to QuickRide?{" "}
          <Link to="/register" style={{ fontWeight: 700, textDecoration: "underline" }}>
            Register as Customer
          </Link>{" "}
          or{" "}
          <Link to="/driver/register" style={{ fontWeight: 700, textDecoration: "underline" }}>
            Register as Driver
          </Link>
        </div>
      </div>
    </div>
  );
}
