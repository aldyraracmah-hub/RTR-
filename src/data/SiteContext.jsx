import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../admin/api";
import { mapCar } from "./cars";

// Satu tempat untuk data publik dari backend: daftar mobil + kontak (site_settings).
// Pemilik mengubah harga / foto / nomor WhatsApp di dashboard -> langsung tampil di sini.
const Ctx = createContext(null);

export function SiteProvider({ children }) {
  const [state, setState] = useState({ cars: [], contact: {}, loading: true, error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const [cars, info] = await Promise.all([api("/cars"), api("/info")]);
      setState({ cars: cars.data.map(mapCar), contact: info.data.contact || {}, loading: false, error: "" });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message || "Gagal memuat data" }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo(() => ({ ...state, reload: load }), [state, load]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSite = () => useContext(Ctx);

export const waUrl = (number, text) => (number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : "#");
