export interface ParsedGmapsResult {
  raw: string;
  embedUrl: string | null;
  directUrl: string | null;
  coordinates: { lat: number; lng: number } | null;
  kind: "coordinates" | "embed" | "url" | "empty";
}

/**
 * Mengurai input koordinat (misal: -6.178306, 106.631889), kode <iframe>, atau URL Google Maps
 * menjadi URL embed dan URL buka langsung.
 */
export function parseGmapsInput(rawInput?: string | null): ParsedGmapsResult {
  const raw = (rawInput || "").trim();
  if (!raw) {
    return { raw: "", embedUrl: null, directUrl: null, coordinates: null, kind: "empty" };
  }

  // 1. Jika user menempelkan tag <iframe ... src="...">
  const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
  const cleaned = iframeMatch ? iframeMatch[1].trim() : raw;

  // 2. Jika input berupa pasangan koordinat lat, lng
  const coordOnlyMatch = cleaned.match(
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/
  );
  if (coordOnlyMatch) {
    const lat = parseFloat(coordOnlyMatch[1]);
    const lng = parseFloat(coordOnlyMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return {
        raw: cleaned,
        embedUrl: `https://maps.google.com/maps?q=${lat},${lng}&z=17&output=embed`,
        directUrl: `https://www.google.com/maps?q=${lat},${lng}`,
        coordinates: { lat, lng },
        kind: "coordinates",
      };
    }
  }

  // 3. Jika sudah berupa URL embed Google Maps
  if (cleaned.includes("/maps/embed") || cleaned.includes("output=embed")) {
    const coordInEmbed = cleaned.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
    return {
      raw: cleaned,
      embedUrl: cleaned,
      directUrl: coordInEmbed
        ? `https://www.google.com/maps?q=${coordInEmbed[1]},${coordInEmbed[2]}`
        : cleaned,
      coordinates: coordInEmbed
        ? { lat: parseFloat(coordInEmbed[1]), lng: parseFloat(coordInEmbed[2]) }
        : null,
      kind: "embed",
    };
  }

  // 4. Jika berupa URL Google Maps standar yang memuat @lat,lng atau q=lat,lng
  const urlCoordMatch =
    cleaned.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
    cleaned.match(/[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (urlCoordMatch) {
    const lat = parseFloat(urlCoordMatch[1]);
    const lng = parseFloat(urlCoordMatch[2]);
    return {
      raw: cleaned,
      embedUrl: `https://maps.google.com/maps?q=${lat},${lng}&z=17&output=embed`,
      directUrl: cleaned,
      coordinates: { lat, lng },
      kind: "url",
    };
  }

  // 5. URL Google Maps lainnya (misal shortlink maps.app.goo.gl)
  return {
    raw: cleaned,
    embedUrl: null,
    directUrl: /^https?:\/\//i.test(cleaned)
      ? cleaned
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleaned)}`,
    coordinates: null,
    kind: "url",
  };
}

/**
 * Validasi & normalisasi link share Bhumi ATR/BPN (https://bhumi.atrbpn.go.id/peta...).
 * Menolak skema berbahaya seperti javascript: atau data:.
 */
export function normalizeBhumiUrl(rawInput?: string | null): string | null {
  const raw = (rawInput || "").trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("bhumi.atrbpn.go.id")) return `https://${raw}`;
  return null;
}
