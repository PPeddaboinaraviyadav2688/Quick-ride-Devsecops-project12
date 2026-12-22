export type UserRole = "CUSTOMER" | "DRIVER" | "ADMIN";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone: string;
  role: UserRole;
  emergency_contact: string;
  saved_home_address: string;
  saved_work_address: string;
  is_active: boolean;
  created_at: string;
}

export type RideType = "BIKE_SAVER" | "BIKE_STANDARD" | "BIKE_EXPRESS";

export interface Vehicle {
  id: number;
  vehicle_type: RideType;
  make: string;
  model: string;
  registration_number: string;
  color: string;
  helmet_available: boolean;
}

export type DriverApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface DriverProfile {
  id: number;
  user: User;
  license_number: string;
  approval_status: DriverApprovalStatus;
  rejection_reason: string;
  is_online: boolean;
  current_latitude: number | null;
  current_longitude: number | null;
  last_location_update: string | null;
  rating: string;
  total_rides: number;
  total_earnings: string;
  vehicle: Vehicle;
  created_at: string;
}

export interface FareOption {
  ride_type: RideType;
  display_name: string;
  description: string;
  base_fare: string;
  per_km_rate: string;
  per_minute_rate: string;
  minimum_fare: string;
  surge_multiplier: string;
  estimated_fare: string;
}

export interface FareEstimateResponse {
  estimated_distance_km: string;
  estimated_duration_min: number;
  options: FareOption[];
}

export interface FareConfigItem {
  id: number;
  ride_type: RideType;
  display_name: string;
  description: string;
  base_fare: string;
  per_km_rate: string;
  per_minute_rate: string;
  minimum_fare: string;
  surge_multiplier: string;
  is_active: boolean;
  updated_at: string;
}

export type RideStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "DRIVER_ARRIVING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentStatus = "UNPAID" | "PAID";
export type PaymentMethod = "UPI_SIM" | "CASH" | "CARD_SIM" | "WALLET_SIM";

export interface RideDriverSummary {
  id: number;
  name: string;
  phone: string;
  rating: string;
  vehicle: Vehicle;
}

export interface Ride {
  id: number;
  booking_code: string;
  customer: number;
  customer_name: string;
  customer_phone: string;
  driver: number | null;
  driver_details: RideDriverSummary | null;
  ride_type: RideType;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  drop_address: string;
  drop_latitude: number;
  drop_longitude: number;
  estimated_distance_km: string;
  estimated_duration_min: number;
  estimated_fare: string;
  final_fare: string | null;
  status: RideStatus;
  ride_pin: string | null;
  driver_latitude: number | null;
  driver_longitude: number | null;
  cancellation_reason: string;
  cancelled_by: string;
  payment_status: PaymentStatus;
  requested_at: string;
  accepted_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  online_drivers_nearby?: number;
}

export interface NearbyDriver {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  vehicle_type: RideType;
  vehicle_model: string;
  rating: string;
}

export interface PaymentRecord {
  id: number;
  ride: number;
  booking_code: string;
  pickup_address: string;
  drop_address: string;
  amount: string;
  method: PaymentMethod;
  status: "PENDING" | "SUCCESS" | "FAILED";
  transaction_reference: string;
  paid_at: string;
}

export interface DriverEarnings {
  total_earnings: string;
  today_earnings: string;
  total_completed_rides: number;
  rating: string;
  recent_rides: Array<{
    id: number;
    booking_code: string;
    pickup_address: string;
    drop_address: string;
    distance_km: string;
    fare: string;
    completed_at: string | null;
  }>;
}

export interface AdminReports {
  overview: {
    total_bookings: number;
    completed_bookings: number;
    cancelled_bookings: number;
    active_bookings: number;
    total_revenue: string;
    collected_payments: string;
    today_bookings: number;
    today_revenue: string;
    total_customers: number;
    total_drivers: number;
    pending_driver_approvals: number;
    online_drivers: number;
  };
  status_breakdown: Record<string, number>;
  daily_trend: Array<{
    date: string;
    bookings: number;
    completed: number;
    revenue: string;
  }>;
}

export interface LocationPoint {
  address: string;
  latitude: number;
  longitude: number;
}
