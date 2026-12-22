import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { adminApi, ApiError } from "../api/client";
import { ApprovalBadge, PaymentBadge, RideStatusBadge } from "../components/StatusBadge";
import type {
  AdminReports,
  DriverApprovalStatus,
  DriverProfile,
  FareConfigItem,
  Ride,
  User,
} from "../types";

type AdminTab = "reports" | "drivers" | "availability" | "customers" | "bookings" | "fares";

export function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>("reports");
  const [reports, setReports] = useState<AdminReports | null>(null);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [availability, setAvailability] = useState<{
    summary: {
      total_drivers: number;
      approved_drivers: number;
      online_drivers: number;
      busy_drivers: number;
      available_idle_drivers: number;
    };
    drivers: Array<{
      id: number;
      name: string;
      username: string;
      phone: string;
      approval_status: DriverApprovalStatus;
      is_online: boolean;
      on_active_ride: boolean;
      current_latitude: number | null;
      current_longitude: number | null;
      vehicle: string;
    }>;
  } | null>(null);
  const [customers, setCustomers] = useState<Array<User & { total_rides: number }>>([]);
  const [bookings, setBookings] = useState<Ride[]>([]);
  const [fares, setFares] = useState<FareConfigItem[]>([]);

  const [bookingStatusFilter, setBookingStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = useCallback(async () => {
    setError("");
    try {
      const [rep, drv, avail, cust, bkg, fr] = await Promise.all([
        adminApi.getReports(),
        adminApi.getDrivers(),
        adminApi.getDriverAvailability(),
        adminApi.getCustomers(),
        adminApi.getBookings(bookingStatusFilter),
        adminApi.getFares(),
      ]);
      setReports(rep);
      setDrivers(drv.results);
      setAvailability(avail);
      setCustomers(cust.results);
      setBookings(bkg.results);
      setFares(fr.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  }, [bookingStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDriverApproval = async (driverId: number, status: DriverApprovalStatus) => {
    setError("");
    setNotice("");
    try {
      const reason = status === "REJECTED" ? "Verification criteria not met" : "";
      await adminApi.approveDriver(driverId, status, reason);
      setNotice(`Driver status updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update driver approval.");
    }
  };

  const handleToggleCustomer = async (userId: number, nextActive: boolean) => {
    setError("");
    setNotice("");
    try {
      await adminApi.toggleCustomerStatus(userId, nextActive);
      setNotice(`Customer account ${nextActive ? "activated" : "deactivated"}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update customer status.");
    }
  };

  const handleFareChange = (fareId: number, field: keyof FareConfigItem, value: string | boolean) => {
    setFares((prev) =>
      prev.map((f) => (f.id === fareId ? { ...f, [field]: value } : f))
    );
  };

  const handleSaveFare = async (fare: FareConfigItem) => {
    setError("");
    setNotice("");
    try {
      await adminApi.updateFare(fare.id, {
        base_fare: fare.base_fare,
        per_km_rate: fare.per_km_rate,
        per_minute_rate: fare.per_minute_rate,
        minimum_fare: fare.minimum_fare,
        surge_multiplier: fare.surge_multiplier,
        is_active: fare.is_active,
      });
      setNotice(`Saved fare configuration for ${fare.display_name}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save fare config.");
    }
  };

  if (loading) {
    return <div className="qr-container">Loading Admin Operations Console...</div>;
  }

  return (
    <div className="qr-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.6rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <ShieldCheck size={24} /> QuickRide Admin Console
          </h1>
          <p style={{ margin: "0.2rem 0 0", color: "#6b7280", fontSize: "0.9rem" }}>
            Manage driver approvals, customers, bookings, fares, and platform analytics.
          </p>
        </div>
        <button type="button" onClick={loadAll} className="qr-btn qr-btn-outline qr-btn-sm">
          <RefreshCw size={14} /> Refresh Data
        </button>
      </div>

      {error && <div className="qr-alert qr-alert-error">{error}</div>}
      {notice && <div className="qr-alert qr-alert-success">{notice}</div>}

      {reports && (
        <div className="qr-grid-stats">
          <div className="qr-stat-card">
            <div className="qr-stat-label">Total Bookings</div>
            <div className="qr-stat-value">{reports.overview.total_bookings}</div>
          </div>
          <div className="qr-stat-card">
            <div className="qr-stat-label">Completed Revenue</div>
            <div className="qr-stat-value">₹{reports.overview.total_revenue}</div>
          </div>
          <div className="qr-stat-card">
            <div className="qr-stat-label">Online Captains</div>
            <div className="qr-stat-value">{reports.overview.online_drivers} / {reports.overview.total_drivers}</div>
          </div>
          <div className="qr-stat-card">
            <div className="qr-stat-label">Pending Driver Approvals</div>
            <div className="qr-stat-value">{reports.overview.pending_driver_approvals}</div>
          </div>
        </div>
      )}

      <div className="qr-tabs">
        {(
          [
            ["reports", "Booking Reports"],
            ["drivers", "Drivers & Approvals"],
            ["availability", "Driver Availability"],
            ["customers", "Customers"],
            ["bookings", "All Bookings"],
            ["fares", "Fare Configuration"],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`qr-tab ${tab === key ? "active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "reports" && reports && (
        <div className="qr-card">
          <h2 className="qr-card-title">Booking & Revenue Report (Last 7 Days)</h2>
          <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", marginBottom: "1rem", fontSize: "0.9rem" }}>
            <span>Completed: <strong>{reports.overview.completed_bookings}</strong></span>
            <span>Active: <strong>{reports.overview.active_bookings}</strong></span>
            <span>Cancelled: <strong>{reports.overview.cancelled_bookings}</strong></span>
            <span>Collected Payments: <strong>₹{reports.overview.collected_payments}</strong></span>
            <span>Total Customers: <strong>{reports.overview.total_customers}</strong></span>
          </div>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bookings</th>
                  <th>Completed</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {reports.daily_trend.map((day) => (
                  <tr key={day.date}>
                    <td><strong>{day.date}</strong></td>
                    <td>{day.bookings}</td>
                    <td>{day.completed}</td>
                    <td>₹{day.revenue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "drivers" && (
        <div className="qr-card">
          <h2 className="qr-card-title">Manage Drivers & Approvals</h2>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>License</th>
                  <th>Vehicle</th>
                  <th>Approval</th>
                  <th>Stats</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {drivers.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.user.full_name}</strong>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                        {d.user.username} • {d.user.phone}
                      </div>
                    </td>
                    <td>{d.license_number}</td>
                    <td>
                      {d.vehicle ? (
                        <div>
                          <div>{d.vehicle.make} {d.vehicle.model}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                            {d.vehicle.registration_number} ({d.vehicle.vehicle_type})
                          </div>
                        </div>
                      ) : "—"}
                    </td>
                    <td><ApprovalBadge status={d.approval_status} /></td>
                    <td>{d.total_rides} rides • ₹{d.total_earnings}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        {d.approval_status !== "APPROVED" && (
                          <button
                            type="button"
                            onClick={() => handleDriverApproval(d.id, "APPROVED")}
                            className="qr-btn qr-btn-success qr-btn-sm"
                          >
                            Approve
                          </button>
                        )}
                        {d.approval_status !== "REJECTED" && (
                          <button
                            type="button"
                            onClick={() => handleDriverApproval(d.id, "REJECTED")}
                            className="qr-btn qr-btn-danger qr-btn-sm"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "availability" && availability && (
        <div className="qr-card">
          <h2 className="qr-card-title">Live Driver Availability</h2>
          <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", marginBottom: "1rem", fontSize: "0.9rem" }}>
            <span>Approved: <strong>{availability.summary.approved_drivers}</strong></span>
            <span>Online: <strong>{availability.summary.online_drivers}</strong></span>
            <span>On Active Ride: <strong>{availability.summary.busy_drivers}</strong></span>
            <span>Idle Available: <strong>{availability.summary.available_idle_drivers}</strong></span>
          </div>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Approval</th>
                  <th>Status</th>
                  <th>Coordinates</th>
                </tr>
              </thead>
              <tbody>
                {availability.drivers.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong> ({d.phone})</td>
                    <td>{d.vehicle}</td>
                    <td><ApprovalBadge status={d.approval_status} /></td>
                    <td>
                      <span className={`qr-badge ${d.is_online ? "qr-badge-green" : "qr-badge-gray"}`}>
                        {d.on_active_ride ? "ON RIDE" : d.is_online ? "ONLINE" : "OFFLINE"}
                      </span>
                    </td>
                    <td>
                      {d.current_latitude && d.current_longitude
                        ? `${d.current_latitude.toFixed(4)}, ${d.current_longitude.toFixed(4)}`
                        : "No location"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "customers" && (
        <div className="qr-card">
          <h2 className="qr-card-title">Manage Customers</h2>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email / Phone</th>
                  <th>Rides</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.full_name}</strong>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>@{c.username}</div>
                    </td>
                    <td>
                      <div>{c.email}</div>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{c.phone}</div>
                    </td>
                    <td>{c.total_rides}</td>
                    <td>
                      <span className={`qr-badge ${c.is_active ? "qr-badge-green" : "qr-badge-red"}`}>
                        {c.is_active ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleCustomer(c.id, !c.is_active)}
                        className={`qr-btn qr-btn-sm ${c.is_active ? "qr-btn-danger" : "qr-btn-success"}`}
                      >
                        {c.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "bookings" && (
        <div className="qr-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
            <h2 className="qr-card-title" style={{ margin: 0 }}>All Platform Bookings</h2>
            <select
              className="qr-select"
              style={{ width: "auto" }}
              value={bookingStatusFilter}
              onChange={(e) => setBookingStatusFilter(e.target.value)}
              aria-label="Filter bookings by status"
            >
              <option value="">All Statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="ACCEPTED">Driver Assigned</option>
              <option value="DRIVER_ARRIVING">Driver Arriving</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Customer</th>
                  <th>Driver</th>
                  <th>Route</th>
                  <th>Fare</th>
                  <th>Status</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.booking_code}</strong></td>
                    <td>{b.customer_name}</td>
                    <td>{b.driver_details ? b.driver_details.name : "—"}</td>
                    <td style={{ fontSize: "0.84rem" }}>
                      {b.pickup_address} → {b.drop_address}
                    </td>
                    <td><strong>₹{b.final_fare || b.estimated_fare}</strong></td>
                    <td><RideStatusBadge status={b.status} /></td>
                    <td><PaymentBadge status={b.payment_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "fares" && (
        <div className="qr-card">
          <h2 className="qr-card-title">Manage Fare Configuration</h2>
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Tier</th>
                  <th>Base Fare (₹)</th>
                  <th>Per Km (₹)</th>
                  <th>Per Min (₹)</th>
                  <th>Min Fare (₹)</th>
                  <th>Surge</th>
                  <th>Active</th>
                  <th>Save</th>
                </tr>
              </thead>
              <tbody>
                {fares.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <strong>{f.display_name}</strong>
                      <div style={{ fontSize: "0.76rem", color: "#6b7280" }}>{f.ride_type}</div>
                    </td>
                    <td>
                      <input
                        className="qr-input"
                        style={{ width: 85 }}
                        type="number"
                        step="0.5"
                        value={f.base_fare}
                        onChange={(e) => handleFareChange(f.id, "base_fare", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        className="qr-input"
                        style={{ width: 85 }}
                        type="number"
                        step="0.5"
                        value={f.per_km_rate}
                        onChange={(e) => handleFareChange(f.id, "per_km_rate", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        className="qr-input"
                        style={{ width: 85 }}
                        type="number"
                        step="0.25"
                        value={f.per_minute_rate}
                        onChange={(e) => handleFareChange(f.id, "per_minute_rate", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        className="qr-input"
                        style={{ width: 85 }}
                        type="number"
                        step="0.5"
                        value={f.minimum_fare}
                        onChange={(e) => handleFareChange(f.id, "minimum_fare", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        className="qr-input"
                        style={{ width: 75 }}
                        type="number"
                        step="0.1"
                        value={f.surge_multiplier}
                        onChange={(e) => handleFareChange(f.id, "surge_multiplier", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={f.is_active}
                        onChange={(e) => handleFareChange(f.id, "is_active", e.target.checked)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleSaveFare(f)}
                        className="qr-btn qr-btn-primary qr-btn-sm"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
