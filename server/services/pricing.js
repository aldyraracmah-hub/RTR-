import { HttpError, dayCount } from "../utils.js";

export async function loadFees(client) {
  const { rows } = await client.query("SELECT area, fee_per_12h FROM driver_fees");
  return Object.fromEntries(rows.map((r) => [r.area, r.fee_per_12h]));
}

/**
 * Aturan harga (dari flyer):
 *  - Lepas kunci   : harga/hari mobil x hari (pemakaian 24 jam)
 *  - Dengan sopir  : harga mobil/hari + biaya sopir PER 12 JAM (rute dalam kota 150rb, luar kota 200rb).
 *                    Jumlah paket 12 jam default = jumlah hari; isi driver_shifts bila sopir dipakai lebih lama.
 *  - Hiace         : wajib sopir, harga per trip 12 jam SUDAH termasuk BBM & sopir
 */
export function calcQuote({ model, service, area, start_date, end_date, driver_shifts, fees }) {
  const days = dayCount(start_date, end_date);
  if (model.driver_required && service !== "with_driver") {
    throw new HttpError(400, `${model.name} wajib memakai sopir`);
  }
  if (model.base_price == null) {
    return { price_on_request: true, days, unit: model.price_unit, rental_amount: null, driver_amount: null, driver_shifts: null, total: null };
  }
  let driverFee = 0, shifts = null;
  if (service === "with_driver" && !model.driver_included) {
    if (!area) throw new HttpError(400, "area (in_city / out_city) wajib untuk sewa dengan sopir");
    driverFee = fees[area];
    shifts = driver_shifts ?? days;
  }
  const rental = model.base_price * days;
  const driver = driverFee * (shifts ?? 0);
  return {
    price_on_request: false,
    days,
    unit: model.price_unit,
    base_price: model.base_price,
    driver_fee_per_12h: driverFee,
    driver_shifts: shifts,
    rental_amount: rental,
    driver_amount: driver,
    total: rental + driver
  };
}
