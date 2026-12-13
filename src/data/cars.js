// Data mobil TIDAK lagi ditulis di sini — semuanya diambil dari backend (GET /api/cars).
// File ini hanya berisi pembantu format & pemetaan data API -> bentuk yang dipakai komponen.

export const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(value);

const TRANS_LABEL = { manual: "Manual", automatic: "Matic" };

export const transmissionLabel = (list = []) =>
  [...list].sort().map((t) => TRANS_LABEL[t] || t).join(" / ") || "—";

// Foto bisa berupa URL Supabase (https://...) atau file lokal (/images/...). Keduanya valid.
export const FALLBACK_IMG = "/images/rtr-logo.png";

export function mapCar(c) {
  return {
    id: c.slug,                       // dipakai di URL /booking/:id
    slug: c.slug,
    name: c.name,
    category: c.category,
    price: c.base_price,              // null = "hubungi kami"
    priceUnit: c.price_unit,          // per_day | per_trip
    seats: c.seats,
    transmission: transmissionLabel(c.transmissions),
    transmissions: c.transmissions || [],
    fuel: c.fuel,
    image: c.image_url || FALLBACK_IMG,
    tag: c.tag,
    description: c.description,
    features: c.features || [],
    driverRequired: c.driver_required,
    driverIncluded: c.driver_included,
    totalUnits: c.total_units
  };
}
