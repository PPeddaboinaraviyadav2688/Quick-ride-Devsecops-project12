import { useEffect, useState } from "react";
import { CreditCard, History } from "lucide-react";
import { ApiError, paymentsApi, ridesApi } from "../api/client";
import { PaymentBadge, RideStatusBadge } from "../components/StatusBadge";
import type { PaymentMethod, PaymentRecord, Ride } from "../types";

export function RideHistoryPage() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI_SIM");

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const [ridesRes, payRes] = await Promise.all([
        ridesApi.listRides(),
        paymentsApi.getHistory(),
      ]);
      setRides(ridesRes.results);
      setPayments(payRes.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load ride history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handlePayRide = async (rideId: number) => {
    setError("");
    setNotice("");
    try {
      const res = await paymentsApi.simulatePayment(rideId, method);
      setNotice(`Paid ₹${res.payment.amount} (${res.payment.transaction_reference}).`);
      await fetchHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Payment failed.");
    }
  };

  return (
    <div className="qr-container">
      <h1 style={{ margin: "0 0 1rem", fontSize: "1.55rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <History size={22} /> Ride & Payment History
      </h1>

      {error && <div className="qr-alert qr-alert-error">{error}</div>}
      {notice && <div className="qr-alert qr-alert-success">{notice}</div>}

      <div className="qr-card" style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
          <h2 className="qr-card-title" style={{ margin: 0 }}>Your Rides</h2>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <label htmlFor="hist-pay-method" style={{ fontSize: "0.84rem", fontWeight: 600 }}>
              Payment Method:
            </label>
            <select
              id="hist-pay-method"
              className="qr-select"
              style={{ width: "auto" }}
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              <option value="UPI_SIM">Simulated UPI</option>
              <option value="CASH">Cash</option>
              <option value="CARD_SIM">Simulated Card</option>
              <option value="WALLET_SIM">Wallet (Sim)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p>Loading rides...</p>
        ) : rides.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No rides booked yet.</p>
        ) : (
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Route</th>
                  <th>Captain</th>
                  <th>Fare</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rides.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.booking_code}</strong>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                        {new Date(r.requested_at).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: "0.85rem" }}>
                        <strong>From:</strong> {r.pickup_address}
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "#4b5563" }}>
                        <strong>To:</strong> {r.drop_address}
                      </div>
                    </td>
                    <td>
                      {r.driver_details ? (
                        <div>
                          <div>{r.driver_details.name}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                            {r.driver_details.vehicle.registration_number}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: "#9ca3af" }}>Unassigned</span>
                      )}
                    </td>
                    <td>
                      <strong>₹{r.final_fare || r.estimated_fare}</strong>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{r.estimated_distance_km} km</div>
                    </td>
                    <td>
                      <RideStatusBadge status={r.status} />
                    </td>
                    <td>
                      <PaymentBadge status={r.payment_status} />
                    </td>
                    <td>
                      {r.status === "COMPLETED" && r.payment_status === "UNPAID" ? (
                        <button
                          type="button"
                          onClick={() => handlePayRide(r.id)}
                          className="qr-btn qr-btn-success qr-btn-sm"
                        >
                          <CreditCard size={14} /> Pay Now
                        </button>
                      ) : (
                        <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="qr-card">
        <h2 className="qr-card-title">Simulated Payment Receipts</h2>
        {payments.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No payment receipts yet.</p>
        ) : (
          <div className="qr-table-wrap">
            <table className="qr-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Booking</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.transaction_reference}</strong></td>
                    <td>{p.booking_code}</td>
                    <td>{p.method}</td>
                    <td><strong>₹{p.amount}</strong></td>
                    <td>{new Date(p.paid_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
