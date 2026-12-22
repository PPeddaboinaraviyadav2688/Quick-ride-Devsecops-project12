import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import App from "../App";
import { CustomerDashboardPage } from "../pages/CustomerDashboardPage";
import { MemoryRouter } from "react-router-dom";

describe("QuickRide Frontend", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders QuickRide landing page and portal links", () => {
    render(<App />);
    expect(screen.getAllByText(/QuickRide/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Beat the gridlock/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Book Your First Ride/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Join as a Captain/i })).toBeInTheDocument();
  });

  it("allows customer to estimate fare and displays bike ride options", async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const urlStr = String(url);
      if (urlStr.includes("/rides/active/")) {
        return Promise.resolve(
          new Response(JSON.stringify({ active_ride: null }), { status: 200 })
        );
      }
      if (urlStr.includes("/drivers/nearby/")) {
        return Promise.resolve(
          new Response(JSON.stringify({ results: [] }), { status: 200 })
        );
      }
      if (urlStr.includes("/rides/")) {
        if (urlStr.includes("/rides/estimate/")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                estimated_distance_km: "4.50",
                estimated_duration_min: 12,
                options: [
                  {
                    ride_type: "BIKE_SAVER",
                    display_name: "QuickBike Saver",
                    description: "Budget ride",
                    base_fare: "15.00",
                    per_km_rate: "7.00",
                    per_minute_rate: "0.75",
                    minimum_fare: "25.00",
                    surge_multiplier: "1.00",
                    estimated_fare: "55.50",
                  },
                  {
                    ride_type: "BIKE_STANDARD",
                    display_name: "QuickBike",
                    description: "Fast everyday bike taxi",
                    base_fare: "20.00",
                    per_km_rate: "9.00",
                    per_minute_rate: "1.00",
                    minimum_fare: "30.00",
                    surge_multiplier: "1.00",
                    estimated_fare: "72.50",
                  },
                ],
              }),
              { status: 200 }
            )
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ results: [] }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <CustomerDashboardPage />
      </MemoryRouter>
    );

    const checkBtn = await screen.findByRole("button", { name: /Check Estimated Fare/i });
    await userEvent.click(checkBtn);

    await waitFor(() => {
      expect(screen.getByText("QuickBike Saver")).toBeInTheDocument();
      expect(screen.getByText("₹72.50")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Confirm & Book Bike Ride/i })).toBeInTheDocument();
    });
  });
});
