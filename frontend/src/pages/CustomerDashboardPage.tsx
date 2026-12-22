import { useCallback, useEffect, useState } from "react";
import {
  Bike,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { ApiError, driversApi, paymentsApi, ridesApi } from "../api/client";
import { RideMap } from "../components/RideMap";
import { PaymentBadge, RideStatusBadge } from "../components/StatusBadge";
import { POPULAR_LOCATIONS, searchOsmLocations } from "../data/locations";
import type {
  FareEstimateResponse,
  LocationPoint,
  NearbyDriver,
  PaymentMethod,
  PaymentRecord,
  Ride,
  RideType,
} from "../types";

export function CustomerDashboardPage() {
  const [pickupQuery, setPickupQuery] = useState(POPULAR_LOCATIONS[0].address);
  const [dropQuery, setDropQuery] = useState(POPULAR_LOCATIONS[1].address);
  const [pickup, setPickup] = useState<LocationPoint>(POPULAR_LOCATIONS[0]);
  const [drop, setDrop] = useState<LocationPoint>(POPULAR_LOCATIONS[1]);
  const [pickupSuggestions, setPickupSuggestions] = useState<LocationPoint[]>([]);
  const [dropSuggestions, setDropSuggestions] = useState<LocationPoint[]>([]);
  const [selectionMode, setSelectionMode] = useState<"pickup" | "drop" | null>(null);

  const [estimate, setEstimate] = useState<FareEstimateResponse | null>(null);
  const [selectedRideType, setSelectedRideType] = useState<RideType>("BIKE_STANDARD");
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [completedUnpaidRide, setCompletedUnpaidRide] = useState<Ride | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI_SIM");
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("Change of plans");

  const [nearbyDrivers, setNearbyDrivers] = useState<NearbyDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadState = useCallback(async () => {
    try {
      const [activeRes, nearbyRes] = await Promise.all([
        ridesApi.getActiveRide(),
        driversApi.getNearbyDrivers(),
      ]);
      setNearbyDrivers(nearbyRes.results);

      if (activeRes.active_ride) {
        setActiveRide(activeRes.active_ride);
        setCompletedUnpaidRide(null);
      } else {
        // Check if most recent ride just completed and needs simulated payment
        const prevId = activeRide?.id;
        setActiveRide(null);
        if (prevId) {
          const latest = await ridesApi.getRide(prevId);
          if (latest.status === "COMPLETED" && latest.payment_status === "UNPAID") {
            setCompletedUnpaidRide(latest);
          }
        } else {
          const history = await ridesApi.listRides("COMPLETED");
          const unpaid = history.results.find((r) => r.payment_status === "UNPAID") || null;
          setCompletedUnpaidRide(unpaid);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [activeRide?.id]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Poll active ride every 5 seconds for live updates
  useEffect(() => {
    if (!activeRide) return;
    const id = window.setInterval(() => {
      loadState();
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeRide, loadState]);

  const handleSearchAddress = async (kind: "pickup" | "drop") => {
    const query = kind === "pickup" ? pickupQuery : dropQuery;
    const matches = await searchOsmLocations(query);
    if (kind === "pickup") setPickupSuggestions(matches);
    else setDropSuggestions(matches);
  };

  const handleMapSelect = (lat: number, lng: number) => {
    if (!selectionMode) return;
    const pt: LocationPoint = {
      address: `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      latitude: lat,
      longitude: lng,
    };
    if (selectionMode === "pickup") {
      setPickup(pt);
      setPickupQuery(pt.address);
      setPickupSuggestions([]);
    } else {
      setDrop(pt);
      setDropQuery(pt.address);
      setDropSuggestions([]);
    }
    setSelectionMode(null);
    setEstimate(null);
  };

  const handleEstimateFare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const est = await ridesApi.estimateFare({
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        drop_latitude: drop.latitude,
        drop_longitude: drop.longitude,
      });
      setEstimate(est);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not estimate fare.");
    } finally {
      setBusy(false);
    }
  };

  const handleBookRide = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const ride = await ridesApi.createRide({
        ride_type: selectedRideType,
        pickup_address: pickup.address,
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        drop_address: drop.address,
        drop_latitude: drop.latitude,
        drop_longitude: drop.longitude,
      });
      setActiveRide(ride);
      setEstimate(null);
      setReceipt(null);
      setNotice(`Ride ${ride.booking_code} booked! Share PIN ${ride.ride_pin} with your captain.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Booking failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRide = async () => {
    if (!activeRide) return;
    setError("");
    setBusy(true);
    try {
      const cancelled = await ridesApi.cancelRide(activeRide.id, cancelReason);
      setActiveRide(null);
      setNotice(`Ride ${cancelled.booking_code} was cancelled.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to cancel ride.");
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
      setNotice(`Captain location updated (${res.remaining_km} km to waypoint).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Simulation step failed.");
    }
  };

  const handleSimulatePayment = async () => {
    if (!completedUnpaidRide) return;
    setError("");
    setBusy(true);
    try {
      const res = await paymentsApi.simulatePayment(completedUnpaidRide.id, paymentMethod);
      setReceipt(res.payment);
      setCompletedUnpaidRide(null);
      setNotice(`Simulated payment ${res.payment.transaction_reference} succeeded!`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Payment simulation failed.");
    } finally {
      setBusy(false);
    }
  };

  const mapPickup: LocationPoint | null = activeRide
    ? {
        address: activeRide.pickup_address,
        latitude: activeRide.pickup_latitude,
        longitude: activeRide.pickup_longitude,
      }
    : pickup;

  const mapDrop: LocationPoint | null = activeRide
    ? {
        address: activeRide.drop_address,
        latitude: activeRide.drop_latitude,
        longitude: activeRide.drop_longitude,
      }
    : drop;

  const activeDriverPos =
    activeRide && activeRide.driver_latitude && activeRide.driver_longitude
      ? { latitude: activeRide.driver_latitude, longitude: activeRide.driver_longitude }
      : null;

  return (
    <div className="qr-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.6rem" }}>Customer Ride Dashboard</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#6b7280", fontSize: "0.92rem" }}>
            {nearbyDrivers.length} verified QuickRide captains online nearby
          </p>
        </div>
        <button type="button" onClick={loadState} className="qr-btn qr-btn-outline qr-btn-sm">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="qr-alert qr-alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="qr-alert qr-alert-success">
          <span>{notice}</span>
        </div>
      )}

      {receipt && (
        <div className="qr-card" style={{ marginBottom: "1.5rem", borderColor: "#16a34a" }}>
          <h2 className="qr-card-title" style={{ color: "#15803d" }}>
            <CheckCircle2 size={20} /> Payment Receipt (Simulated)
          </h2>
          <p style={{ margin: "0 0 0.4rem" }}>
            <strong>Transaction Ref:</strong> {receipt.transaction_reference} |{" "}
            <strong>Booking:</strong> {receipt.booking_code}
          </p>
          <p style={{ margin: 0, color: "#4b5563" }}>
            <strong>Amount Paid:</strong> ₹{receipt.amount} via {receipt.method}
          </p>
        </div>
      )}

      <div className="qr-grid-2">
        <div>
          {loading ? (
            <div className="qr-card">Loading ride workspace...</div>
          ) : activeRide ? (
            <div className="qr-card qr-card-elevated">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem" }}>
                <span style={{ fontWeight: 800, fontSize: "1.05rem" }}>{activeRide.booking_code}</span>
                <RideStatusBadge status={activeRide.status} />
              </div>

              {activeRide.ride_pin && (
                <div style={{ marginBottom: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#fefce8", padding: "0.75rem", borderRadius: 10, border: "1px solid #fde047" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", color: "#854d0e" }}>
                      Ride Start PIN
                    </div>
                    <div style={{ fontSize: "0.82rem", color: "#713f12" }}>
                      Share with captain at pickup
                    </div>
                  </div>
                  <span className="qr-pin-box">{activeRide.ride_pin}</span>
                </div>
              )}

              <div style={{ fontSize: "0.9rem", display: "grid", gap: "0.5rem", marginBottom: "1rem" }}>
                <div>
                  <strong>Pickup:</strong> {activeRide.pickup_address}
                </div>
                <div>
                  <strong>Drop:</strong> {activeRide.drop_address}
                </div>
                <div style={{ display: "flex", gap: "1rem", color: "#4b5563" }}>
                  <span>Distance: <strong>{activeRide.estimated_distance_km} km</strong></span>
                  <span>Est. Fare: <strong>₹{activeRide.estimated_fare}</strong></span>
                </div>
              </div>

              {activeRide.driver_details ? (
                <div style={{ background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 10, padding: "0.85rem", marginBottom: "1rem" }}>
                  <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
                    Captain: {activeRide.driver_details.name} ({activeRide.driver_details.rating}★)
                  </div>
                  <div style={{ fontSize: "0.86rem", color: "#4b5563" }}>
                    Phone: {activeRide.driver_details.phone}
                  </div>
                  <div style={{ fontSize: "0.86rem", color: "#4b5563" }}>
                    Bike: {activeRide.driver_details.vehicle.make} {activeRide.driver_details.vehicle.model} •{" "}
                    <strong>{activeRide.driver_details.vehicle.registration_number}</strong>
                  </div>
                </div>
              ) : (
                <div className="qr-alert qr-alert-info">
                  <span>Searching for an online QuickRide captain to accept your booking...</span>
                </div>
              )}

              <div style={{ display: "grid", gap: "0.65rem" }}>
                {["ACCEPTED", "DRIVER_ARRIVING", "IN_PROGRESS"].includes(activeRide.status) && (
                  <button
                    type="button"
                    onClick={handleSimulateStep}
                    className="qr-btn qr-btn-dark qr-btn-block"
                  >
                    <Navigation size={16} /> Simulate Captain Location Step
                  </button>
                )}

                {["REQUESTED", "ACCEPTED", "DRIVER_ARRIVING"].includes(activeRide.status) && (
                  <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.35rem" }}>
                    <input
                      className="qr-input"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Cancellation reason"
                      aria-label="Cancellation reason"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancelRide}
                      className="qr-btn qr-btn-danger"
                    >
                      <XCircle size={16} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : completedUnpaidRide ? (
            <div className="qr-card qr-card-elevated">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <h2 className="qr-card-title" style={{ margin: 0 }}>
                  <CreditCard size={18} /> Complete Simulated Payment
                </h2>
                <PaymentBadge status={completedUnpaidRide.payment_status} />
              </div>
              <p style={{ fontSize: "0.9rem", color: "#4b5563" }}>
                Ride <strong>{completedUnpaidRide.booking_code}</strong> is completed!
                Total fare: <strong>₹{completedUnpaidRide.final_fare || completedUnpaidRide.estimated_fare}</strong>
              </p>

              <div className="qr-form-group">
                <label className="qr-label" htmlFor="pay-method">Payment Method (Simulated)</label>
                <select
                  id="pay-method"
                  className="qr-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                >
                  <option value="UPI_SIM">Simulated UPI</option>
                  <option value="CASH">Cash to Captain</option>
                  <option value="CARD_SIM">Simulated Card</option>
                  <option value="WALLET_SIM">QuickRide Wallet (Sim)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleSimulatePayment}
                className="qr-btn qr-btn-success qr-btn-block"
              >
                {busy ? "Processing..." : `Pay ₹${completedUnpaidRide.final_fare || completedUnpaidRide.estimated_fare} (Simulated)`}
              </button>
            </div>
          ) : (
            <div className="qr-card qr-card-elevated">
              <h2 className="qr-card-title">
                <MapPin size={18} /> Book a Bike Taxi
              </h2>

              <form onSubmit={handleEstimateFare}>
                <div className="qr-form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label className="qr-label" htmlFor="pickup-input">Pickup Location</label>
                    <button
                      type="button"
                      className="qr-chip"
                      onClick={() => setSelectionMode(selectionMode === "pickup" ? null : "pickup")}
                    >
                      {selectionMode === "pickup" ? "Cancel Map Pick" : "Pick on Map"}
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <input
                      id="pickup-input"
                      className="qr-input"
                      value={pickupQuery}
                      onChange={(e) => {
                        setPickupQuery(e.target.value);
                        setPickup((prev) => ({ ...prev, address: e.target.value }));
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="qr-btn qr-btn-outline qr-btn-sm"
                      onClick={() => handleSearchAddress("pickup")}
                      aria-label="Search pickup address"
                    >
                      <Search size={15} />
                    </button>
                  </div>
                  <div className="qr-preset-chips">
                    {POPULAR_LOCATIONS.slice(0, 4).map((loc) => (
                      <button
                        key={`p-${loc.address}`}
                        type="button"
                        className="qr-chip"
                        onClick={() => {
                          setPickup(loc);
                          setPickupQuery(loc.address);
                          setPickupSuggestions([]);
                          setEstimate(null);
                        }}
                      >
                        {loc.address.split(",")[0]}
                      </button>
                    ))}
                  </div>
                  {pickupSuggestions.length > 0 && (
                    <div style={{ marginTop: "0.4rem", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
                      {pickupSuggestions.map((s) => (
                        <button
                          key={`${s.latitude}-${s.longitude}`}
                          type="button"
                          onClick={() => {
                            setPickup(s);
                            setPickupQuery(s.address);
                            setPickupSuggestions([]);
                            setEstimate(null);
                          }}
                          style={{ display: "block", width: "100%", textAlign: "left", padding: "0.45rem 0.65rem", border: 0, borderBottom: "1px solid #f3f4f6", background: "transparent", cursor: "pointer", fontSize: "0.82rem" }}
                        >
                          {s.address}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="qr-form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label className="qr-label" htmlFor="drop-input">Destination</label>
                    <button
                      type="button"
                      className="qr-chip"
                      onClick={() => setSelectionMode(selectionMode === "drop" ? null : "drop")}
                    >
                      {selectionMode === "drop" ? "Cancel Map Pick" : "Pick on Map"}
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <input
                      id="drop-input"
                      className="qr-input"
                      value={dropQuery}
                      onChange={(e) => {
                        setDropQuery(e.target.value);
                        setDrop((prev) => ({ ...prev, address: e.target.value }));
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="qr-btn qr-btn-outline qr-btn-sm"
                      onClick={() => handleSearchAddress("drop")}
                      aria-label="Search drop address"
                    >
                      <Search size={15} />
                    </button>
                  </div>
                  <div className="qr-preset-chips">
                    {POPULAR_LOCATIONS.slice(1, 5).map((loc) => (
                      <button
                        key={`d-${loc.address}`}
                        type="button"
                        className="qr-chip"
                        onClick={() => {
                          setDrop(loc);
                          setDropQuery(loc.address);
                          setDropSuggestions([]);
                          setEstimate(null);
                        }}
                      >
                        {loc.address.split(",")[0]}
                      </button>
                    ))}
                  </div>
                  {dropSuggestions.length > 0 && (
                    <div style={{ marginTop: "0.4rem", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
                      {dropSuggestions.map((s) => (
                        <button
                          key={`${s.latitude}-${s.longitude}`}
                          type="button"
                          onClick={() => {
                            setDrop(s);
                            setDropQuery(s.address);
                            setDropSuggestions([]);
                            setEstimate(null);
                          }}
                          style={{ display: "block", width: "100%", textAlign: "left", padding: "0.45rem 0.65rem", border: 0, borderBottom: "1px solid #f3f4f6", background: "transparent", cursor: "pointer", fontSize: "0.82rem" }}
                        >
                          {s.address}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button type="submit" disabled={busy} className="qr-btn qr-btn-dark qr-btn-block">
                  {busy ? "Calculating..." : "Check Estimated Fare"}
                </button>
              </form>

              {estimate && (
                <div style={{ marginTop: "1.25rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: "#4b5563", marginBottom: "0.75rem" }}>
                    <span>Est. Distance: <strong>{estimate.estimated_distance_km} km</strong></span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Clock size={14} /> <strong>{estimate.estimated_duration_min} mins</strong>
                    </span>
                  </div>

                  {estimate.options.map((opt) => (
                    <div
                      key={opt.ride_type}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedRideType(opt.ride_type)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setSelectedRideType(opt.ride_type);
                      }}
                      className={`qr-ride-option ${selectedRideType === opt.ride_type ? "selected" : ""}`}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                        <Bike size={22} />
                        <div>
                          <div style={{ fontWeight: 700 }}>{opt.display_name}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{opt.description}</div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>₹{opt.estimated_fare}</div>
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleBookRide}
                    className="qr-btn qr-btn-primary qr-btn-block"
                    style={{ marginTop: "0.5rem" }}
                  >
                    {busy ? "Booking..." : "Confirm & Book Bike Ride"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <RideMap
            pickup={mapPickup}
            drop={mapDrop}
            driverPosition={activeDriverPos}
            nearbyDrivers={activeRide ? [] : nearbyDrivers}
            selectionMode={selectionMode}
            onMapSelect={handleMapSelect}
          />
        </div>
      </div>
    </div>
  );
}
