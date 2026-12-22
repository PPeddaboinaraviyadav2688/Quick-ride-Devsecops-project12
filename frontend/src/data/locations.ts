import type { LocationPoint } from "../types";

export const BENGALURU_CENTER: [number, number] = [12.9716, 77.5946];

export const POPULAR_LOCATIONS: LocationPoint[] = [
  { address: "Indiranagar Metro Station, Bengaluru", latitude: 12.9784, longitude: 77.6408 },
  { address: "MG Road Metro Station, Bengaluru", latitude: 12.9756, longitude: 77.6066 },
  { address: "Koramangala 4th Block, Bengaluru", latitude: 12.9352, longitude: 77.6245 },
  { address: "Cubbon Park, Bengaluru", latitude: 12.9763, longitude: 77.5929 },
  { address: "HSR Layout Sector 2, Bengaluru", latitude: 12.9121, longitude: 77.6446 },
  { address: "Majestic Bus Stand (Kempegowda), Bengaluru", latitude: 12.9767, longitude: 77.5713 },
  { address: "Whitefield ITPL Main Rd, Bengaluru", latitude: 12.9852, longitude: 77.7367 },
  { address: "Electronic City Phase 1, Bengaluru", latitude: 12.8452, longitude: 77.6602 },
];

export async function searchOsmLocations(query: string): Promise<LocationPoint[]> {
  const trimmed = query.trim();
  if (!trimmed) return POPULAR_LOCATIONS;

  // First check local quick matches so UI responds instantly even offline
  const localMatches = POPULAR_LOCATIONS.filter((loc) =>
    loc.address.toLowerCase().includes(trimmed.toLowerCase())
  );

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
    });
    if (!res.ok) return localMatches;
    const data = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
    }>;
    const remote = data.map((item) => ({
      address: item.display_name,
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
    }));
    return remote.length > 0 ? remote : localMatches;
  } catch {
    return localMatches;
  }
}
