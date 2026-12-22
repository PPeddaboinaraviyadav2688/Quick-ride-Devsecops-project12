import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types";

export function roleHomePath(role: UserRole): string {
  if (role === "DRIVER") return "/driver/dashboard";
  if (role === "ADMIN") return "/admin/dashboard";
  return "/customer/dashboard";
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactElement;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="qr-container" style={{ textAlign: "center", paddingTop: "3rem" }}>
        Loading your QuickRide session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }

  return children;
}
