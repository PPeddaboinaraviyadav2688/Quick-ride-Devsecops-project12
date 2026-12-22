import type {
  AdminReports,
  DriverApprovalStatus,
  DriverEarnings,
  DriverProfile,
  FareConfigItem,
  FareEstimateResponse,
  NearbyDriver,
  PaymentMethod,
  PaymentRecord,
  Ride,
  RideStatus,
  RideType,
  User,
  UserRole,
  Vehicle,
} from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

const ACCESS_KEY = "quickride_access_token";
const REFRESH_KEY = "quickride_refresh_token";
const USER_KEY = "quickride_user";

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function getStoredTokens() {
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveAuthSession(access: string, refresh: string, user: User) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function updateStoredUser(user: User) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

function formatErrorMessage(payload: Record<string, unknown>): string {
  if (typeof payload.error === "string" && payload.error) {
    if (payload.details && typeof payload.details === "object" && !Array.isArray(payload.details)) {
      const entries = Object.entries(payload.details as Record<string, unknown>);
      const firstFieldErr = entries.find(([k]) => k !== "detail" && k !== "non_field_errors");
      if (firstFieldErr) {
        const [field, val] = firstFieldErr;
        const msg = Array.isArray(val) ? String(val[0]) : String(val);
        return `${field}: ${msg}`;
      }
      if ("non_field_errors" in (payload.details as Record<string, unknown>)) {
        const nfe = (payload.details as Record<string, unknown>).non_field_errors;
        return Array.isArray(nfe) ? String(nfe[0]) : String(nfe);
      }
    }
    return payload.error;
  }
  if (typeof payload.detail === "string") {
    return payload.detail;
  }
  return "Request failed. Please check your input and try again.";
}

async function refreshAccessToken(): Promise<string | null> {
  const { refresh } = getStoredTokens();
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access?: string };
    if (data.access) {
      localStorage.setItem(ACCESS_KEY, data.access);
      return data.access;
    }
    return null;
  } catch {
    return null;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  auth = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const { access } = getStoredTokens();
    if (access) {
      headers.set("Authorization", `Bearer ${access}`);
    }
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && auth) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      headers.set("Authorization", `Bearer ${newAccess}`);
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
      });
    }
  }

  const text = await response.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!response.ok) {
    throw new ApiError(formatErrorMessage(data), response.status, data.details ?? data);
  }

  return data as unknown as T;
}

export const authApi = {
  registerCustomer(payload: {
    username: string;
    email: string;
    password: string;
    confirm_password: string;
    first_name: string;
    last_name: string;
    phone: string;
    emergency_contact?: string;
  }) {
    return apiRequest<{ access: string; refresh: string; user: User }>(
      "/auth/register/",
      { method: "POST", body: JSON.stringify(payload) },
      false
    );
  },

  registerDriver(payload: {
    username: string;
    email: string;
    password: string;
    confirm_password: string;
    first_name: string;
    last_name: string;
    phone: string;
    license_number: string;
    vehicle_type: RideType;
    make: string;
    model: string;
    registration_number: string;
    color: string;
    helmet_available: boolean;
  }) {
    return apiRequest<{
      access: string;
      refresh: string;
      user: User;
      driver: DriverProfile;
    }>(
      "/drivers/register/",
      { method: "POST", body: JSON.stringify(payload) },
      false
    );
  },

  login(payload: { identifier: string; password: string; expected_role?: UserRole }) {
    return apiRequest<{ access: string; refresh: string; user: User }>(
      "/auth/login/",
      { method: "POST", body: JSON.stringify(payload) },
      false
    );
  },

  getProfile() {
    return apiRequest<User>("/users/profile/");
  },

  updateProfile(payload: Partial<User>) {
    return apiRequest<User>("/users/profile/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export const ridesApi = {
  estimateFare(payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    drop_latitude: number;
    drop_longitude: number;
  }) {
    return apiRequest<FareEstimateResponse>("/rides/estimate/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createRide(payload: {
    ride_type: RideType;
    pickup_address: string;
    pickup_latitude: number;
    pickup_longitude: number;
    drop_address: string;
    drop_latitude: number;
    drop_longitude: number;
  }) {
    return apiRequest<Ride>("/rides/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listRides(statusFilter?: string) {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    return apiRequest<{ results: Ride[] }>(`/rides/${q}`);
  },

  getActiveRide() {
    return apiRequest<{ active_ride: Ride | null }>("/rides/active/");
  },

  getRide(rideId: number) {
    return apiRequest<Ride>(`/rides/${rideId}/`);
  },

  cancelRide(rideId: number, reason: string) {
    return apiRequest<Ride>(`/rides/${rideId}/cancel/`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  acceptRide(rideId: number) {
    return apiRequest<Ride>(`/rides/${rideId}/accept/`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  rejectRide(rideId: number) {
    return apiRequest<{ detail: string }>(`/rides/${rideId}/reject/`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  updateRideStatus(rideId: number, status: RideStatus, ridePin?: string) {
    return apiRequest<Ride>(`/rides/${rideId}/status/`, {
      method: "POST",
      body: JSON.stringify({ status, ride_pin: ridePin || "" }),
    });
  },

  simulateLocationStep(rideId: number) {
    return apiRequest<{ ride: Ride; remaining_km: number; arrived: boolean }>(
      `/rides/${rideId}/simulate-step/`,
      {
        method: "POST",
        body: JSON.stringify({}),
      }
    );
  },
};

export const driversApi = {
  getProfile() {
    return apiRequest<DriverProfile>("/drivers/profile/");
  },

  updateVehicle(payload: Partial<Vehicle>) {
    return apiRequest<Vehicle>("/drivers/vehicle/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  setAvailability(isOnline: boolean, latitude?: number, longitude?: number) {
    return apiRequest<DriverProfile>("/drivers/availability/", {
      method: "POST",
      body: JSON.stringify({ is_online: isOnline, latitude, longitude }),
    });
  },

  updateLocation(latitude: number, longitude: number) {
    return apiRequest<{ latitude: number; longitude: number; last_location_update: string }>(
      "/drivers/location/",
      {
        method: "POST",
        body: JSON.stringify({ latitude, longitude }),
      }
    );
  },

  getRequests() {
    return apiRequest<{
      results: Ride[];
      is_online: boolean;
      approval_status: DriverApprovalStatus;
    }>("/drivers/requests/");
  },

  getRides() {
    return apiRequest<{ results: Ride[] }>("/drivers/rides/");
  },

  getEarnings() {
    return apiRequest<DriverEarnings>("/drivers/earnings/");
  },

  getNearbyDrivers() {
    return apiRequest<{ results: NearbyDriver[] }>("/drivers/nearby/");
  },
};

export const paymentsApi = {
  simulatePayment(rideId: number, method: PaymentMethod) {
    return apiRequest<{ message: string; payment: PaymentRecord }>("/payments/simulate/", {
      method: "POST",
      body: JSON.stringify({ ride_id: rideId, method }),
    });
  },

  getHistory() {
    return apiRequest<{ results: PaymentRecord[] }>("/payments/history/");
  },

  getReceipt(rideId: number) {
    return apiRequest<PaymentRecord>(`/payments/ride/${rideId}/`);
  },
};

export const adminApi = {
  getCustomers(search = "") {
    const q = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiRequest<{
      results: Array<User & { total_rides: number }>;
    }>(`/admin-panel/customers/${q}`);
  },

  toggleCustomerStatus(userId: number, isActive: boolean) {
    return apiRequest<{ id: number; username: string; is_active: boolean }>(
      `/admin-panel/customers/${userId}/status/`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      }
    );
  },

  getDrivers(approvalStatus = "") {
    const q = approvalStatus ? `?approval_status=${encodeURIComponent(approvalStatus)}` : "";
    return apiRequest<{ results: DriverProfile[] }>(`/admin-panel/drivers/${q}`);
  },

  approveDriver(
    driverId: number,
    approvalStatus: DriverApprovalStatus,
    rejectionReason = ""
  ) {
    return apiRequest<DriverProfile>(`/admin-panel/drivers/${driverId}/approval/`, {
      method: "POST",
      body: JSON.stringify({
        approval_status: approvalStatus,
        rejection_reason: rejectionReason,
      }),
    });
  },

  getDriverAvailability() {
    return apiRequest<{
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
        last_location_update: string | null;
        vehicle: string;
      }>;
    }>("/admin-panel/drivers/availability/");
  },

  getBookings(statusFilter = "", search = "") {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search) params.set("search", search);
    const q = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<{ results: Ride[] }>(`/admin-panel/bookings/${q}`);
  },

  getFares() {
    return apiRequest<{ results: FareConfigItem[] }>("/admin-panel/fares/");
  },

  updateFare(fareId: number, payload: Partial<FareConfigItem>) {
    return apiRequest<FareConfigItem>(`/admin-panel/fares/${fareId}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  getReports() {
    return apiRequest<AdminReports>("/admin-panel/reports/");
  },
};
