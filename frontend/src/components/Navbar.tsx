import { Bike, LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="qr-navbar">
      <div className="qr-navbar-inner">
        <Link to="/" className="qr-brand">
          <span className="qr-brand-badge">
            <Bike size={20} strokeWidth={2.5} />
          </span>
          <span>QuickRide</span>
        </Link>

        <nav className="qr-nav-links" aria-label="Primary navigation">
          {!user && (
            <>
              <NavLink to="/" className="qr-nav-link">
                Home
              </NavLink>
              <NavLink to="/login" className="qr-nav-link">
                Login
              </NavLink>
              <NavLink to="/register" className="qr-nav-link">
                Book a Ride
              </NavLink>
              <NavLink to="/driver/register" className="qr-nav-link">
                Drive with Us
              </NavLink>
            </>
          )}

          {user?.role === "CUSTOMER" && (
            <>
              <NavLink to="/customer/dashboard" className="qr-nav-link">
                Book & Track
              </NavLink>
              <NavLink to="/customer/history" className="qr-nav-link">
                Ride History
              </NavLink>
              <NavLink to="/customer/profile" className="qr-nav-link">
                Profile
              </NavLink>
            </>
          )}

          {user?.role === "DRIVER" && (
            <NavLink to="/driver/dashboard" className="qr-nav-link">
              Captain Console
            </NavLink>
          )}

          {user?.role === "ADMIN" && (
            <NavLink to="/admin/dashboard" className="qr-nav-link">
              <ShieldCheck size={15} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              Admin Console
            </NavLink>
          )}
        </nav>

        {user ? (
          <div className="qr-nav-user">
            <span className="qr-role-pill">{user.role}</span>
            <span style={{ fontSize: "0.88rem", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}>
              <UserIcon size={15} />
              {user.full_name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="qr-btn qr-btn-primary qr-btn-sm"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        ) : (
          <div className="qr-nav-user">
            <Link to="/login" className="qr-btn qr-btn-primary qr-btn-sm">
              Sign In
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
