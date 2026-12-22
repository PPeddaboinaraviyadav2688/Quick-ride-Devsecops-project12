import React, { useState } from "react";
import { User as UserIcon } from "lucide-react";
import { ApiError, authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function CustomerProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    first_name: user?.first_name || "",
    last_name: user?.last_name || "",
    phone: user?.phone || "",
    emergency_contact: user?.emergency_contact || "",
    saved_home_address: user?.saved_home_address || "",
    saved_work_address: user?.saved_work_address || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await authApi.updateProfile(form);
      await refreshProfile();
      setNotice("Profile updated successfully.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="qr-container" style={{ maxWidth: 720 }}>
      <h1 style={{ margin: "0 0 1rem", fontSize: "1.55rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <UserIcon size={22} /> Customer Profile
      </h1>

      {error && <div className="qr-alert qr-alert-error">{error}</div>}
      {notice && <div className="qr-alert qr-alert-success">{notice}</div>}

      <div className="qr-card">
        <div style={{ marginBottom: "1rem", fontSize: "0.9rem", color: "#6b7280" }}>
          Account: <strong>{user?.username}</strong> ({user?.email})
        </div>

        <form onSubmit={handleSubmit}>
          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="prof-first">First Name</label>
              <input
                id="prof-first"
                className="qr-input"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="prof-last">Last Name</label>
              <input
                id="prof-last"
                className="qr-input"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
          </div>

          <div className="qr-form-row">
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="prof-phone">Phone</label>
              <input
                id="prof-phone"
                className="qr-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="qr-form-group">
              <label className="qr-label" htmlFor="prof-emerg">Emergency Contact</label>
              <input
                id="prof-emerg"
                className="qr-input"
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              />
            </div>
          </div>

          <div className="qr-form-group">
            <label className="qr-label" htmlFor="prof-home">Saved Home Address</label>
            <input
              id="prof-home"
              className="qr-input"
              value={form.saved_home_address}
              onChange={(e) => setForm({ ...form, saved_home_address: e.target.value })}
            />
          </div>

          <div className="qr-form-group">
            <label className="qr-label" htmlFor="prof-work">Saved Work Address</label>
            <input
              id="prof-work"
              className="qr-input"
              value={form.saved_work_address}
              onChange={(e) => setForm({ ...form, saved_work_address: e.target.value })}
            />
          </div>

          <button type="submit" disabled={saving} className="qr-btn qr-btn-primary">
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
