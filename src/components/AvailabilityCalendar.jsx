import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../admin/api";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const pad = (n) => String(n).padStart(2, "0");
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayStr = () => { const d = new Date(); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); };
const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const TLABEL = { manual: "Manual", automatic: "Matic" };

// Kalender ketersediaan per jenis mobil.
// - MERAH  : semua unit jenis mobil ini terpakai -> tanggal tidak bisa dipilih.
// - KUNING : salah satu transmisi (mis. Matic) sudah habis, transmisi lain masih ada -> tanggal bisa dipilih,
//            tetapi transmisi yang habis tidak bisa dipilih (diatur di halaman booking lewat onDays).
// - Bila pelanggan sudah memilih transmisi, tanggal di mana transmisi itu habis ikut tampil merah.
export default function AvailabilityCalendar({ slug, transmission, start, end, onChange, onDays }) {
  const today = todayStr();
  const [view, setView] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [days, setDays] = useState({});     // { "2026-12-20": { status, available_units, total_units } }
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState("");
  const [hover, setHover] = useState("");

  // Data tiap bulan diambil saat bulan itu dibuka. Ganti mobil / transmisi -> muat ulang.
  useEffect(() => { setDays({}); }, [slug]);

  useEffect(() => {
    let live = true;
    const first = ymd(view.y, view.m, 1);
    const last = ymd(view.y, view.m, new Date(view.y, view.m + 1, 0).getDate());
    setLoading(true); setFailed(false);
    api(`/cars/${encodeURIComponent(slug)}/calendar?start_date=${first}&end_date=${last}`)
      .then((r) => {
        if (!live) return;
        setDays((prev) => {
          const next = { ...prev };
          r.data.forEach((x) => { next[String(x.date).slice(0, 10)] = x; });
          return next;
        });
      })
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [slug, view.y, view.m]);

  useEffect(() => { onDays?.(days); }, [days]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Tanggal tidak bisa dipilih bila semua unit penuh, atau transmisi pilihan pelanggan habis di tanggal itu.
  const soldOut = (s, t) => (days[s]?.by_transmission || []).some((x) => x.transmission === t && x.available === 0);
  const isFull = (s) => days[s]?.status === "full" || (!!transmission && soldOut(s, transmission));

  // Ada tanggal penuh di antara a..b (inklusif)?
  const hasFullBetween = (a, b) => {
    for (let s = a; s <= b; s = addDays(s, 1)) if (isFull(s)) return true;
    return false;
  };

  const pick = (s) => {
    setHint("");
    if (s < today || isFull(s)) return;
    // Mulai baru: belum ada tanggal, sudah lengkap, atau klik sebelum tanggal mulai
    if (!start || end || s < start) { onChange(s, ""); return; }
    if (hasFullBetween(start, s)) {
      setHint("Ada tanggal yang sudah penuh di antara pilihan Anda. Pilih rentang lain atau mulai dari tanggal setelahnya.");
      onChange(s, "");
      return;
    }
    onChange(start, s);
  };

  const shift = (n) => setView((v) => {
    const d = new Date(v.y, v.m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const atCurrentMonth = view.y === new Date().getFullYear() && view.m === new Date().getMonth();

  const cells = useMemo(() => {
    const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;   // Senin = kolom pertama
    const count = new Date(view.y, view.m + 1, 0).getDate();
    return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => ymd(view.y, view.m, i + 1))];
  }, [view]);

  const monthDays = cells.filter(Boolean);
  // Baris tabel = jenis transmisi yang dimiliki mobil ini
  const rows = useMemo(() => {
    const set = new Set();
    Object.values(days).forEach((d) => (d.by_transmission || []).forEach((x) => set.add(x.transmission)));
    return [...set].sort();
  }, [days]);

  // Pratinjau rentang saat mengarahkan kursor setelah memilih tanggal mulai
  const previewEnd = start && !end && hover && hover > start && !hasFullBetween(start, hover) ? hover : "";
  const rangeEnd = end || previewEnd;

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => shift(-1)} disabled={atCurrentMonth} aria-label="Bulan sebelumnya"><ChevronLeft size={16} /></button>
        <strong>{MONTHS[view.m]} {view.y}</strong>
        <button type="button" className="cal-nav" onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight size={16} /></button>
      </div>

      <div className="cal-grid cal-week">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      <div className={loading ? "cal-grid cal-loading" : "cal-grid"}>
        {cells.map((s, i) => {
          if (!s) return <span key={`e${i}`} />;
          const info = days[s];
          const past = s < today;
          const full = isFull(s);
          const partial = !full && info?.status === "partial";
          const isStart = s === start;
          const isEnd = s === end;
          const inRange = start && rangeEnd && s > start && s < rangeEnd;
          const cls = ["cal-day",
            past && "past", full && "full", partial && "partial", s === today && "today",
            (isStart || isEnd) && "selected", inRange && "in-range", (previewEnd && s === previewEnd) && "in-range"
          ].filter(Boolean).join(" ");
          return (
            <button
              key={s} type="button" className={cls} disabled={past || full}
              onClick={() => pick(s)} onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover("")}
              title={full ? "Penuh" : partial ? `Sebagian penuh: ${(info.by_transmission || []).filter((x) => x.available === 0).map((x) => TLABEL[x.transmission] || x.transmission).join(", ")} habis` : undefined}
            >
              {Number(s.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span><i className="dot ok" /> Tersedia</span>
        <span><i className="dot partial" /> Salah satu transmisi habis</span>
        <span><i className="dot full" /> Penuh</span>
      </div>

      {rows.length > 0 && (
        <div className="cal-table-wrap">
          <table className="cal-table">
            <thead><tr><th>Unit</th>{monthDays.map((d) => <th key={d}>{Number(d.slice(8))}</th>)}</tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t}>
                  <td className="u">{TLABEL[t] || t}</td>
                  {monthDays.map((d) => <td key={d} className={days[d] ? (soldOut(d, t) ? "d c-full" : "d c-ok") : "d"} title={soldOut(d, t) ? "Habis" : "Tersedia"} />)}
                </tr>
              ))}
              <tr>
                <td className="u">Semua</td>
                {monthDays.map((d) => <td key={d} className={days[d]?.status === "full" ? "d c-full" : days[d]?.status === "partial" ? "d c-partial" : days[d] ? "d c-ok" : "d"} />)}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {hint && <div className="avail-note warn">{hint}</div>}
      {failed && <div className="avail-note warn">Kalender belum bisa dimuat. Ketersediaan tetap dicek saat Anda memilih tanggal.</div>}
      {!hint && !failed && (
        <p className="cal-help">
          {!start ? "Klik tanggal mulai sewa." : !end ? "Sekarang klik tanggal selesai (boleh tanggal yang sama untuk 1 hari)." : "Klik tanggal lain untuk mengubah jadwal."}
        </p>
      )}
    </div>
  );
}
