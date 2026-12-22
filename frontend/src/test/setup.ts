import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock Leaflet cleanly for jsdom unit tests
vi.mock("leaflet", () => {
  const mockLayerGroup = {
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
  };
  const mockMarker = {
    bindPopup: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
  };
  const mockPolyline = {
    addTo: vi.fn().mockReturnThis(),
  };
  const mockMap = {
    on: vi.fn(),
    remove: vi.fn(),
    fitBounds: vi.fn(),
    setView: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mockMap),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      layerGroup: vi.fn(() => mockLayerGroup),
      marker: vi.fn(() => mockMarker),
      polyline: vi.fn(() => mockPolyline),
      divIcon: vi.fn(() => ({})),
      latLngBounds: vi.fn(() => ({})),
    },
  };
});
