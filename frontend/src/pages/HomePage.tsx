import { Bike, MapPin, ShieldCheck, Wallet, Zap } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { roleHomePath } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";

export function HomePage() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }

  return (
    <div>
      <section className="qr-hero">
        <div className="qr-hero-inner">
          <div>
            <span className="qr-badge qr-badge-yellow" style={{ marginBottom: "1rem" }}>
              <Zap size={13} /> Zero-Traffic City Commutes
            </span>
            <h1>
              Beat the gridlock with <span>QuickRide</span> bike taxis.
            </h1>
            <p style={{ color: "#d1d5db", fontSize: "1.05rem", maxWidth: 540, marginBottom: "1.75rem" }}>
              Instant pickup, transparent bike fares, verified captains, live OpenStreetMap
              tracking, and seamless simulated checkout — built for fast everyday travel.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <Link to="/register" className="qr-btn qr-btn-primary">
                <Bike size={18} />
                Book Your First Ride
              </Link>
              <Link to="/driver/register" className="qr-btn qr-btn-outline">
                Join as a Captain
              </Link>
              <Link to="/login" className="qr-btn qr-btn-dark" style={{ borderColor: "#374151" }}>
                Sign In
              </Link>
            </div>
          </div>

          <div className="qr-card" style={{ color: "#111827" }}>
            <h2 className="qr-card-title">
              <MapPin size={18} /> QuickRide Platform Portals
            </h2>
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <Link to="/login?role=CUSTOMER" className="qr-ride-option" style={{ marginBottom: 0 }}>
                <div>
                  <strong>Customer Portal</strong>
                  <div style={{ fontSize: "0.84rem", color: "#6b7280" }}>
                    Estimate fares, book bike taxis, track captains live, and pay.
                  </div>
                </div>
                <span className="qr-btn qr-btn-primary qr-btn-sm">Login</span>
              </Link>

              <Link to="/login?role=DRIVER" className="qr-ride-option" style={{ marginBottom: 0 }}>
                <div>
                  <strong>Driver / Captain Console</strong>
                  <div style={{ fontSize: "0.84rem", color: "#6b7280" }}>
                    Go online, accept ride requests, verify PIN, and view earnings.
                  </div>
                </div>
                <span className="qr-btn qr-btn-dark qr-btn-sm">Login</span>
              </Link>

              <Link to="/login?role=ADMIN" className="qr-ride-option" style={{ marginBottom: 0 }}>
                <div>
                  <strong>Admin Operations</strong>
                  <div style={{ fontSize: "0.84rem", color: "#6b7280" }}>
                    Approve drivers, configure fares, and monitor booking reports.
                  </div>
                </div>
                <span className="qr-btn qr-btn-outline qr-btn-sm">Login</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="qr-container" style={{ paddingTop: "2.5rem" }}>
        <div className="qr-grid-stats">
          <div className="qr-stat-card">
            <MapPin size={22} />
            <h3 style={{ margin: "0.5rem 0 0.25rem", fontSize: "1rem" }}>OpenStreetMap + Leaflet</h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#6b7280" }}>
              Interactive map pickup selection, route preview, and simulated live captain movement.
            </p>
          </div>
          <div className="qr-stat-card">
            <ShieldCheck size={22} />
            <h3 style={{ margin: "0.5rem 0 0.25rem", fontSize: "1rem" }}>PIN-Protected Rides</h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#6b7280" }}>
              Every booking gets a 4-digit start PIN so the right passenger boards the right bike.
            </p>
          </div>
          <div className="qr-stat-card">
            <Wallet size={22} />
            <h3 style={{ margin: "0.5rem 0 0.25rem", fontSize: "1rem" }}>Transparent Fare Tiers</h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#6b7280" }}>
              Choose QuickBike Saver, Standard, or Express with upfront fare estimates and receipts.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
