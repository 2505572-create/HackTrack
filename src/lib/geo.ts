export interface CityCoord {
  city: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

export const KNOWN_CITIES: CityCoord[] = [
  { city: "Bengaluru", state: "Karnataka", country: "India", lat: 12.9716, lng: 77.5946, aliases: ["bangalore", "blr"] },
  { city: "Mumbai", state: "Maharashtra", country: "India", lat: 19.076, lng: 72.8777, aliases: ["bombay"] },
  { city: "Delhi", state: "Delhi", country: "India", lat: 28.6139, lng: 77.209, aliases: ["new delhi", "ncr", "noida", "gurgaon", "gurugram"] },
  { city: "Hyderabad", state: "Telangana", country: "India", lat: 17.385, lng: 78.4867, aliases: ["hyd"] },
  { city: "Pune", state: "Maharashtra", country: "India", lat: 18.5204, lng: 73.8567 },
  { city: "Chennai", state: "Tamil Nadu", country: "India", lat: 13.0827, lng: 80.2707, aliases: ["madras"] },
  { city: "Kolkata", state: "West Bengal", country: "India", lat: 22.5726, lng: 88.3639, aliases: ["calcutta"] },
  { city: "Ahmedabad", state: "Gujarat", country: "India", lat: 23.0225, lng: 72.5714, aliases: ["gandhinagar"] },
  { city: "Jaipur", state: "Rajasthan", country: "India", lat: 26.9124, lng: 75.7873 },
  { city: "Kochi", state: "Kerala", country: "India", lat: 9.9312, lng: 76.2673, aliases: ["cochin", "ernakulam"] },
  { city: "Thiruvananthapuram", state: "Kerala", country: "India", lat: 8.5241, lng: 76.9366, aliases: ["trivandrum"] },
  { city: "Coimbatore", state: "Tamil Nadu", country: "India", lat: 11.0168, lng: 76.9558 },
  { city: "Vellore", state: "Tamil Nadu", country: "India", lat: 12.9165, lng: 79.1325 },
  { city: "Chandigarh", state: "Chandigarh", country: "India", lat: 30.7333, lng: 76.7794, aliases: ["mohali"] },
  { city: "Indore", state: "Madhya Pradesh", country: "India", lat: 22.7196, lng: 75.8577 },
  { city: "Bhopal", state: "Madhya Pradesh", country: "India", lat: 23.2599, lng: 77.4126 },
  { city: "Lucknow", state: "Uttar Pradesh", country: "India", lat: 26.8467, lng: 80.9462 },
  { city: "Kanpur", state: "Uttar Pradesh", country: "India", lat: 26.4499, lng: 80.3319 },
  { city: "Patna", state: "Bihar", country: "India", lat: 25.5941, lng: 85.1376 },
  { city: "Bhubaneswar", state: "Odisha", country: "India", lat: 20.2961, lng: 85.8245 },
  { city: "Guwahati", state: "Assam", country: "India", lat: 26.1445, lng: 91.7362 },
  { city: "Surat", state: "Gujarat", country: "India", lat: 21.1702, lng: 72.8311 },
  { city: "Nagpur", state: "Maharashtra", country: "India", lat: 21.1458, lng: 79.0882 },
  { city: "Mysuru", state: "Karnataka", country: "India", lat: 12.2958, lng: 76.6394, aliases: ["mysore"] },
  { city: "Mangaluru", state: "Karnataka", country: "India", lat: 12.9141, lng: 74.856, aliases: ["mangalore", "manipal"] },
  { city: "Visakhapatnam", state: "Andhra Pradesh", country: "India", lat: 17.6868, lng: 83.2185, aliases: ["vizag"] },
  { city: "Noida", state: "Uttar Pradesh", country: "India", lat: 28.5355, lng: 77.391, aliases: ["greater noida"] },
  { city: "Gurugram", state: "Haryana", country: "India", lat: 28.4595, lng: 77.0266, aliases: ["gurgaon"] },
  { city: "Vadodara", state: "Gujarat", country: "India", lat: 22.3072, lng: 73.1812, aliases: ["baroda"] },
  { city: "Roorkee", state: "Uttarakhand", country: "India", lat: 29.8543, lng: 77.888 },
  { city: "Kharagpur", state: "West Bengal", country: "India", lat: 22.346, lng: 87.232 },
  { city: "San Francisco", state: "California", country: "United States", lat: 37.7749, lng: -122.4194, aliases: ["sf", "bay area"] },
  { city: "New York", state: "New York", country: "United States", lat: 40.7128, lng: -74.006, aliases: ["nyc"] },
  { city: "Boston", state: "Massachusetts", country: "United States", lat: 42.3601, lng: -71.0589 },
  { city: "Seattle", state: "Washington", country: "United States", lat: 47.6062, lng: -122.3321 },
  { city: "Austin", state: "Texas", country: "United States", lat: 30.2672, lng: -97.7431 },
  { city: "London", state: "England", country: "United Kingdom", lat: 51.5072, lng: -0.1276 },
  { city: "Berlin", state: "Berlin", country: "Germany", lat: 52.52, lng: 13.405 },
  { city: "Singapore", state: "Singapore", country: "Singapore", lat: 1.3521, lng: 103.8198 },
  { city: "Toronto", state: "Ontario", country: "Canada", lat: 43.6532, lng: -79.3832 },
  { city: "Dubai", state: "Dubai", country: "United Arab Emirates", lat: 25.2048, lng: 55.2708 },
  { city: "Tokyo", state: "Tokyo", country: "Japan", lat: 35.6762, lng: 139.6503 },
];

export const INDIAN_STATES = [
  "Andhra Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Delhi",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan",
  "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

export function resolveCityCoords(query: string | null | undefined): CityCoord | null {
  if (!query) return null;
  const q = query.trim().toLowerCase();
  if (!q) return null;
  for (const entry of KNOWN_CITIES) {
    if (entry.city.toLowerCase() === q) return entry;
    if (entry.aliases?.some((a) => a === q)) return entry;
  }
  for (const entry of KNOWN_CITIES) {
    if (q.includes(entry.city.toLowerCase())) return entry;
    if (entry.aliases?.some((a) => q.includes(a))) return entry;
  }
  return null;
}

export function extractLocationParts(text: string | null | undefined): {
  city: string | null;
  state: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
} {
  if (!text) return { city: null, state: null, country: null, lat: null, lng: null };
  const lower = text.toLowerCase();
  const cityMatch = resolveCityCoords(text);
  if (cityMatch) {
    return {
      city: cityMatch.city,
      state: cityMatch.state,
      country: cityMatch.country,
      lat: cityMatch.lat,
      lng: cityMatch.lng,
    };
  }
  const stateMatch = INDIAN_STATES.find((s) => lower.includes(s.toLowerCase()));
  if (stateMatch) {
    return { city: null, state: stateMatch, country: "India", lat: null, lng: null };
  }
  if (lower.includes("india")) return { city: null, state: null, country: "India", lat: null, lng: null };
  if (lower.includes("usa") || lower.includes("united states")) return { city: null, state: null, country: "United States", lat: null, lng: null };
  if (lower.includes("uk") || lower.includes("united kingdom")) return { city: null, state: null, country: "United Kingdom", lat: null, lng: null };
  return { city: null, state: null, country: null, lat: null, lng: null };
}
