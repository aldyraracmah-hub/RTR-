import React, { useCallback, useEffect, useState } from "react";
import { api, iso, rp, uploadImage } from "./api";
import "./admin.css";

const SVC = { self_drive: "Lepas kunci (24 jam)", with_driver: "Dengan sopir (12 jam)" };
const AREA = { in_city: "Dalam kota", out_city: "Luar kota" };
const STATUS = ["pending", "confirmed", "ongoing", "completed", "cancelled"];

function useApi(path) {
  const [d, setD] = useState(null);
  const load = useCallback(() => api(path).then((r) => setD(r.data)).catch(() => setD([])), [path]);
  useEffect(() => { load(); }, [load]);
  return [d, load];
}
const Field = ({ label, children }) => <label>{label}{children}</label>;
const inp = (f, set, k) => ({ value: f[k] ?? "", onChange: (e) => set({ ...f, [k]: e.target.value }) });

/* ───────── Login & ganti password ───────── */
function Login({ onDone }) {
  const [f, setF] = useState({ username: "", password: "" });
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try { setErr(""); onDone((await api("/auth/login", { method: "POST", body: f })).user); } catch (x) { setErr(x.message); }
  };
  return <form className="adm-login" onSubmit={submit}>
    <img src="/images/rtr-logo.png" alt="RTR" /><h2>Login Staf RTR</h2>
    <Field label="Username"><input autoFocus autoComplete="username" {...inp(f, setF, "username")} /></Field>
    <Field label="Password"><input type="password" autoComplete="current-password" {...inp(f, setF, "password")} /></Field>
    {err && <div className="adm-msg err">{err}</div>}
    <button>Masuk</button>
  </form>;
}

function ChangePw({ onDone }) {
  const [f, setF] = useState({ current_password: "", new_password: "" });
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try { await api("/auth/change-password", { method: "POST", body: f }); onDone(); } catch (x) { setErr(x.message); }
  };
  return <form className="adm-login" onSubmit={submit}>
    <h2>Ganti Password</h2><p>Demi keamanan, ganti password bawaan sebelum melanjutkan (min. 10 karakter, huruf + angka).</p>
    <Field label="Password lama"><input type="password" {...inp(f, setF, "current_password")} /></Field>
    <Field label="Password baru"><input type="password" {...inp(f, setF, "new_password")} /></Field>
    {err && <div className="adm-msg err">{err}</div>}
    <button>Simpan</button>
  </form>;
}

/* ───────── Kalender ───────── */
function Calendar({ act }) {
  const [month, setMonth] = useState(iso(new Date()).slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const n = new Date(y, m, 0).getDate();
  const [rows] = useApiRange(`/admin/calendar?start_date=${month}-01&end_date=${month}-${String(n).padStart(2, "0")}`);
  const [models] = useApi("/admin/car-models");
  const [b, setB] = useState({ unit_id: "", start_date: "", end_date: "", notes: "" });
  const units = (models || []).flatMap((mo) => mo.units.filter((u) => u.status !== "retired").map((u) => ({ ...u, model: mo.name })));
  const at = (u, d) => (rows.data || []).find((r) => r.unit_id === u.id && r.start_date <= d && r.end_date >= d);
  return <>
    <div className="adm-card">
      <h3>Kalender unit <input type="month" style={{ width: 170, marginLeft: 10 }} value={month} onChange={(e) => setMonth(e.target.value)} /></h3>
      <table className="cal"><thead><tr><th>Unit</th>{Array.from({ length: n }, (_, i) => <th key={i} style={{ padding: 2, textAlign: "center" }}>{i + 1}</th>)}</tr></thead>
        <tbody>{units.map((u) => <tr key={u.id}><td className="u">{u.label}{u.status === "maintenance" ? " 🔧" : ""}</td>
          {Array.from({ length: n }, (_, i) => {
            const d = `${month}-${String(i + 1).padStart(2, "0")}`, x = at(u, d);
            return <td key={i} className={"d " + (x ? (x.kind === "block" ? "c-block" : "c-" + x.status) : "")}
              title={x ? `${x.kind === "block" ? "BLOK: " + (x.notes || "") : x.customer_name}${x.driver_name ? " · sopir " + x.driver_name : ""}` : ""} />;
          })}</tr>)}</tbody></table>
      <p style={{ color: "#8896a9", fontSize: 11 }}>Biru = dikonfirmasi · Kuning = pending · Hijau = berjalan · Abu gelap = diblok (servis dll). Arahkan kursor ke kotak untuk detail penyewa & sopir.</p>
    </div>
    <div className="adm-card"><h3>Blokir tanggal (servis / dipakai sendiri)</h3>
      <div className="adm-grid">
        <Field label="Unit"><select {...inp(b, setB, "unit_id")}><option value="">Pilih unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></Field>
        <Field label="Mulai"><input type="date" {...inp(b, setB, "start_date")} /></Field>
        <Field label="Selesai"><input type="date" {...inp(b, setB, "end_date")} /></Field>
        <Field label="Catatan"><input {...inp(b, setB, "notes")} /></Field>
        <button onClick={() => act(async () => { await api("/admin/blocks", { method: "POST", body: { ...b, unit_id: +b.unit_id } }); rows.reload(); }, "Tanggal diblokir")}>Blokir</button>
      </div>
      <table style={{ marginTop: 14 }}><tbody>{(rows.data || []).filter((r) => r.kind === "block").map((r) =>
        <tr key={r.id}><td>{r.unit_label}</td><td>{r.start_date} → {r.end_date}</td><td>{r.notes}</td>
          <td><button className="danger sm" onClick={() => act(async () => { await api(`/admin/blocks/${r.id}`, { method: "DELETE" }); rows.reload(); }, "Blok dihapus")}>Hapus</button></td></tr>)}</tbody></table>
    </div>
  </>;
}
function useApiRange(path) {
  const [data, setData] = useState([]);
  const reload = useCallback(() => api(path).then((r) => setData(r.data)).catch(() => setData([])), [path]);
  useEffect(() => { reload(); }, [reload]);
  return [{ data, reload }];
}

/* ───────── Booking ───────── */
const emptyB = { model_slug: "", transmission: "", service: "self_drive", area: "in_city", driver_id: "", start_date: "", end_date: "", customer_name: "", customer_phone: "", customer_nik: "", collateral: "motor", discount: 0, paid_amount: 0, rental_amount: "", notes: "" };

function Bookings({ act, user }) {
  const [f, setF] = useState(emptyB);
  const [models] = useApi("/admin/car-models");
  const [list, reload] = useApi("/admin/bookings?limit=40");
  const [drivers, setDrivers] = useState([]);
  const [q, setQ] = useState(null);
  const model = (models || []).find((m) => m.slug === f.model_slug);
  const ready = model && f.start_date && f.end_date && f.end_date >= f.start_date;
  const withDriver = f.service === "with_driver" || model?.driver_required;

  useEffect(() => { if (model?.driver_required && f.service !== "with_driver") setF((x) => ({ ...x, service: "with_driver" })); }, [model]);
  useEffect(() => {
    if (!ready) { setQ(null); return; }
    api("/quote", { method: "POST", body: { car_slug: f.model_slug, start_date: f.start_date, end_date: f.end_date, service: f.service, area: f.area, transmission: f.transmission || undefined } })
      .then((r) => setQ(r.data)).catch((e) => setQ({ error: e.message }));
    api(`/admin/drivers?start_date=${f.start_date}&end_date=${f.end_date}`).then((r) => setDrivers(r.data)).catch(() => {});
  }, [f.model_slug, f.start_date, f.end_date, f.service, f.area, f.transmission]);

  const save = () => act(async () => {
    const body = { model_slug: f.model_slug, transmission: f.transmission || undefined, service: f.service, start_date: f.start_date, end_date: f.end_date,
      customer_name: f.customer_name, customer_phone: f.customer_phone, discount: +f.discount || 0, paid_amount: +f.paid_amount || 0, notes: f.notes || undefined };
    if (f.service === "with_driver") { body.area = f.area; body.driver_id = f.driver_id ? +f.driver_id : null; }
    if (f.customer_nik) body.customer_nik = f.customer_nik;
    if (f.service === "self_drive") body.collateral = f.collateral;
    if (f.rental_amount !== "") body.rental_amount = +f.rental_amount;
    await api("/admin/bookings", { method: "POST", body });
    setF(emptyB); reload();
  }, "Booking tersimpan & masuk kalender");

  const patch = (id, body, ok) => act(async () => { await api(`/admin/bookings/${id}`, { method: "PATCH", body }); reload(); }, ok);
  const ask = (txt, def) => { const v = window.prompt(txt, def); return v === null || v === "" || isNaN(+v) ? null : +v; };

  return <>
    <div className="adm-card"><h3>Input booking manual</h3>
      <div className="adm-grid">
        <Field label="Mobil"><select {...inp(f, setF, "model_slug")}><option value="">Pilih mobil</option>{(models || []).map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}</select></Field>
        <Field label="Transmisi (opsional)"><select {...inp(f, setF, "transmission")}><option value="">Bebas</option><option value="manual">Manual</option><option value="automatic">Matic</option></select></Field>
        <Field label="Paket"><select {...inp(f, setF, "service")} disabled={model?.driver_required}><option value="self_drive">{SVC.self_drive}</option><option value="with_driver">{SVC.with_driver}</option></select></Field>
        {f.service === "with_driver" && !model?.driver_included && <Field label="Rute sopir"><select {...inp(f, setF, "area")}><option value="in_city">Dalam kota (+Rp150.000 / 12 jam)</option><option value="out_city">Luar kota (+Rp200.000 / 12 jam)</option></select></Field>}
        <Field label="Mulai"><input type="date" {...inp(f, setF, "start_date")} /></Field>
        <Field label="Selesai"><input type="date" {...inp(f, setF, "end_date")} /></Field>
        {withDriver && <Field label="Sopir"><select {...inp(f, setF, "driver_id")}><option value="">Belum ditentukan</option>{drivers.map((d) => <option key={d.id} value={d.id} disabled={d.is_free === false}>{d.name}{d.is_free === false ? " (terpakai)" : ""}</option>)}</select></Field>}
        <Field label="Nama penyewa"><input {...inp(f, setF, "customer_name")} /></Field>
        <Field label="No. HP"><input {...inp(f, setF, "customer_phone")} /></Field>
        <Field label={withDriver ? "NIK KTP (wajib)" : "NIK KTP"}><input maxLength={16} {...inp(f, setF, "customer_nik")} /></Field>
        {f.service === "self_drive" && <Field label="Jaminan"><select {...inp(f, setF, "collateral")}><option value="motor">Sepeda motor</option><option value="deposit">Deposit (tanpa motor)</option></select></Field>}
        {model && model.base_price == null && <Field label="Harga sewa total (Hiace)"><input type="number" {...inp(f, setF, "rental_amount")} /></Field>}
        <Field label="Diskon"><input type="number" {...inp(f, setF, "discount")} /></Field>
        <Field label="Sudah dibayar"><input type="number" {...inp(f, setF, "paid_amount")} /></Field>
        <Field label="Catatan"><input {...inp(f, setF, "notes")} /></Field>
      </div>
      {q && <p className="est">{q.error ? "⚠ " + q.error : <>
        {q.quote.days} hari{f.service === "with_driver" ? " (tiap hari = 12 jam)" : " (tiap hari = 24 jam)"} · {q.quote.price_on_request ? "harga mobil belum ditetapkan" :
          <>Mobil {rp(q.quote.rental_amount)}{q.quote.driver_amount ? ` + sopir ${rp(q.quote.driver_amount)}` : ""} = <b>{rp(q.quote.total)}</b></>} · Unit kosong: <b>{q.available_units}</b></>}</p>}
      <button onClick={save}>Simpan booking</button>
    </div>
    <div className="adm-card"><h3>Daftar booking</h3>
      <table><thead><tr><th>Tanggal</th><th>Unit</th><th>Penyewa</th><th>Paket</th><th>Sopir</th><th>Total</th><th>Dibayar</th><th>Status</th><th></th></tr></thead>
        <tbody>{(list || []).filter((x) => x.kind === "rental").map((x) => <tr key={x.id}>
          <td>{x.start_date} → {x.end_date}</td><td>{x.unit_label}</td><td>{x.customer_name}<br /><small>{x.customer_phone}</small></td>
          <td>{SVC[x.service]?.split(" (")[0]}{x.area ? ` · ${AREA[x.area]}` : ""}</td><td>{x.driver_name || "—"}</td><td>{rp(x.total_price)}</td><td>{rp(x.paid_amount)}</td>
          <td><select value={x.status} onChange={(e) => patch(x.id, { status: e.target.value }, "Status diubah")}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select></td>
          <td><button className="ghost sm" onClick={() => { const v = ask("Total sudah dibayar (Rp):", x.paid_amount); if (v != null) patch(x.id, { paid_amount: v }, "Pembayaran dicatat"); }}>Bayar</button>
            {user.role === "owner" && <button className="ghost sm" style={{ marginLeft: 4 }} onClick={() => { const v = ask("Upah sopir (Rp):", x.driver_payout); if (v != null) patch(x.id, { driver_payout: v }, "Upah sopir dicatat"); }}>Upah</button>}</td>
        </tr>)}</tbody></table>
    </div>
  </>;
}

/* ───────── Mobil & unit ───────── */
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

// Pilih foto -> langsung diunggah ke Supabase Storage -> onChange(urlPublik)
function ImagePicker({ value, onChange, folder, act, label = "Foto", round = false }) {
  const [busy, setBusy] = useState(false);
  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    act(async () => { setBusy(true); try { onChange(await uploadImage(file, folder)); } finally { setBusy(false); } }, "Foto terunggah");
  };
  return <div className="imgpick">
    {value ? <img className={"thumb" + (round ? " round" : "")} src={value} alt="" /> : <div className={"thumb empty" + (round ? " round" : "")}>belum ada foto</div>}
    <label className="filebtn">{busy ? "Mengunggah…" : value ? `Ganti ${label.toLowerCase()}` : `Unggah ${label.toLowerCase()}`}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} hidden /></label>
  </div>;
}

const emptyCar = { name: "", slug: "", slugTouched: false, category: "MPV", seats: 7, fuel: "Bensin", tag: "", description: "", features: "", image_url: "", transmission: "automatic", quantity: 1, base_price: "", price_unit: "per_day", driver_required: false, driver_included: false };

function NewCar({ act, owner, categories, onDone }) {
  const [f, setF] = useState(emptyCar);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => act(async () => {
    const slug = f.slug || slugify(f.name);
    if (!f.name.trim() || !slug) throw new Error("Isi nama mobil");
    const body = {
      slug, name: f.name.trim(), category: f.category.trim(), seats: +f.seats, fuel: f.fuel.trim() || "Bensin",
      image_url: f.image_url || null, tag: f.tag.trim() || null, description: f.description.trim() || null,
      features: f.features.split(",").map((x) => x.trim()).filter(Boolean),
      initial_units: { transmission: f.transmission, quantity: +f.quantity || 1 }
    };
    if (owner) {
      body.price_unit = f.price_unit; body.driver_required = f.driver_required; body.driver_included = f.driver_included;
      body.base_price = f.base_price === "" ? null : +f.base_price;
    }
    await api("/admin/car-models", { method: "POST", body });
    setF(emptyCar); onDone();
  }, "Mobil baru ditambahkan & tampil di website");
  return <div className="adm-card"><h3>Tambah mobil baru</h3>
    <div className="adm-grid">
      <Field label="Nama mobil"><input value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value, slug: x.slugTouched ? x.slug : slugify(e.target.value) }))} placeholder="mis. Xpander Ultimate" /></Field>
      <Field label="Alamat singkat (slug)"><input value={f.slug} onChange={(e) => setF((x) => ({ ...x, slug: slugify(e.target.value), slugTouched: true }))} /></Field>
      <Field label="Kategori"><input list="cat-list" value={f.category} onChange={(e) => set("category", e.target.value)} /><datalist id="cat-list">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
      <Field label="Jumlah kursi"><input type="number" min="1" value={f.seats} onChange={(e) => set("seats", e.target.value)} /></Field>
      <Field label="Bahan bakar"><input value={f.fuel} onChange={(e) => set("fuel", e.target.value)} /></Field>
      <Field label="Label (opsional)"><input value={f.tag} onChange={(e) => set("tag", e.target.value)} placeholder="mis. Baru" /></Field>
      <Field label="Transmisi unit awal"><select value={f.transmission} onChange={(e) => set("transmission", e.target.value)}><option value="automatic">Matic</option><option value="manual">Manual</option></select></Field>
      <Field label="Jumlah unit awal"><input type="number" min="1" max="20" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} /></Field>
      {owner ? <>
        <Field label="Harga (Rp, kosong = hubungi kami)"><input type="number" min="0" value={f.base_price} onChange={(e) => set("base_price", e.target.value)} /></Field>
        <Field label="Satuan harga"><select value={f.price_unit} onChange={(e) => set("price_unit", e.target.value)}><option value="per_day">per hari</option><option value="per_trip">per trip 12 jam</option></select></Field>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input style={{ width: "auto" }} type="checkbox" checked={f.driver_required} onChange={(e) => set("driver_required", e.target.checked)} /> Wajib sopir</label>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input style={{ width: "auto" }} type="checkbox" checked={f.driver_included} onChange={(e) => set("driver_included", e.target.checked)} /> Harga sudah termasuk sopir</label>
      </> : <p style={{ color: "#8896a9", fontSize: 11, margin: 0 }}>Harga diatur pemilik. Sebelum itu mobil tampil “Hubungi kami”.</p>}
    </div>
    <div className="adm-grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 12 }}>
      <Field label="Deskripsi"><textarea rows="2" value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
      <Field label="Fitur (pisahkan dengan koma)"><textarea rows="2" value={f.features} onChange={(e) => set("features", e.target.value)} placeholder="AC, 7 Seater, Bluetooth Audio" /></Field>
    </div>
    <div style={{ margin: "12px 0" }}><ImagePicker value={f.image_url} onChange={(u) => set("image_url", u)} folder="cars" act={act} label="Foto mobil" /></div>
    <button onClick={save}>Simpan mobil baru</button>
  </div>;
}

function EditModel({ m, run, onClose }) {
  const [f, setF] = useState({ name: m.name, category: m.category, seats: m.seats, fuel: m.fuel, tag: m.tag || "", description: m.description || "", features: (m.features || []).join(", ") });
  return <div style={{ marginTop: 12 }}>
    <div className="adm-grid">
      <Field label="Nama"><input {...inp(f, setF, "name")} /></Field><Field label="Kategori"><input {...inp(f, setF, "category")} /></Field>
      <Field label="Kursi"><input type="number" {...inp(f, setF, "seats")} /></Field><Field label="BBM"><input {...inp(f, setF, "fuel")} /></Field>
      <Field label="Label"><input {...inp(f, setF, "tag")} /></Field>
    </div>
    <div className="adm-grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 10 }}>
      <Field label="Deskripsi"><textarea rows="2" {...inp(f, setF, "description")} /></Field>
      <Field label="Fitur (koma)"><textarea rows="2" {...inp(f, setF, "features")} /></Field>
    </div>
    <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
      <button onClick={() => run(async () => {
        await api(`/admin/car-models/${m.id}`, { method: "PATCH", body: { name: f.name.trim(), category: f.category.trim(), seats: +f.seats, fuel: f.fuel.trim(), tag: f.tag.trim() || null, description: f.description.trim() || null, features: f.features.split(",").map((x) => x.trim()).filter(Boolean) } });
        onClose();
      }, "Info mobil disimpan")}>Simpan</button>
      <button className="ghost" onClick={onClose}>Batal</button>
    </div>
  </div>;
}

function Cars({ act, user }) {
  const [models, reload] = useApi("/admin/car-models");
  const [info, reloadInfo] = useApi("/info");
  const [add, setAdd] = useState({});
  const [editing, setEditing] = useState(null);
  const owner = user.role === "owner";
  const run = (fn, ok) => act(async () => { await fn(); reload(); reloadInfo(); }, ok);
  const patchModel = (m, body, ok) => run(() => api(`/admin/car-models/${m.id}`, { method: "PATCH", body }), ok);
  return <>
    {owner && info?.driver_fees && <div className="adm-card"><h3>Biaya sopir per 12 jam</h3>
      {["in_city", "out_city"].map((a) => <span key={a} style={{ marginRight: 14 }}>{AREA[a]}: <b>{rp(info.driver_fees[a])}</b>{" "}
        <button className="ghost sm" onClick={() => { const v = window.prompt(`Biaya sopir ${AREA[a]} per 12 jam (Rp):`, info.driver_fees[a]); if (v === null || v === "" || isNaN(+v) || +v < 0) return; run(() => api(`/owner/driver-fees/${a}`, { method: "PUT", body: { fee_per_12h: +v } }), "Biaya sopir diubah"); }}>Ubah</button></span>)}
    </div>}
    <NewCar act={act} owner={owner} categories={[...new Set((models || []).map((m) => m.category))]} onDone={() => { reload(); reloadInfo(); }} />
    {(models || []).map((m) => <div className="adm-card" key={m.id}>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        <ImagePicker value={m.image_url} folder="cars" act={act} label="Foto" onChange={(url) => patchModel(m, { image_url: url }, "Foto mobil diganti — langsung tampil di website")} />
        <div style={{ flex: 1, minWidth: 240 }}>
          <h3>{m.name} <small style={{ color: "#8896a9" }}>· {m.price_unit === "per_trip" ? "per trip 12 jam" : "per hari"}: {rp(m.base_price)}</small>
            {owner && <button className="ghost sm" style={{ marginLeft: 10 }} onClick={() => { const v = window.prompt("Harga baru (Rp):", m.base_price ?? ""); if (v === null || v === "" || isNaN(+v) || +v <= 0) return; patchModel(m, { base_price: +v }, "Harga diubah — langsung tampil di website"); }}>Ubah harga</button>}</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <button className="ghost sm" onClick={() => patchModel(m, { is_published: !m.is_published }, m.is_published ? "Mobil disembunyikan dari website" : "Mobil ditampilkan di website")}>{m.is_published ? "Sembunyikan dari website" : "Tampilkan di website"}</button>
            <button className="ghost sm" onClick={() => setEditing(editing === m.id ? null : m.id)}>{editing === m.id ? "Tutup edit" : "Edit info"}</button>
            <span style={{ color: m.is_published ? "#1d7a50" : "#b32d2d", fontSize: 11, alignSelf: "center" }}>{m.is_published ? "● tampil" : "● disembunyikan"}</span>
          </div>
          {editing === m.id && <EditModel m={m} run={run} onClose={() => setEditing(null)} />}
        </div>
      </div>
      <div style={{ marginTop: 10 }}>{m.units.filter((u) => u.status !== "retired").map((u) => <span className="chip" key={u.id}>
        {u.label} · {u.transmission === "manual" ? "Manual" : "Matic"}
        <select value={u.status} style={{ width: "auto", padding: 2 }} onChange={(e) => run(() => api(`/admin/units/${u.id}`, { method: "PATCH", body: { status: e.target.value } }), "Status unit diubah")}>
          <option value="active">aktif</option><option value="maintenance">servis</option></select>
        <button className="danger sm" title="Kurangi mobil" onClick={() => window.confirm(`Kurangi unit ${u.label}?`) && run(() => api(`/admin/units/${u.id}`, { method: "DELETE" }), "Unit dikurangi")}>✕</button></span>)}</div>
      <div className="adm-grid" style={{ marginTop: 10, maxWidth: 520 }}>
        <Field label="Transmisi"><select value={add[m.id] || "automatic"} onChange={(e) => setAdd({ ...add, [m.id]: e.target.value })}><option value="automatic">Matic</option><option value="manual">Manual</option></select></Field>
        <button onClick={() => run(() => api(`/admin/car-models/${m.id}/units`, { method: "POST", body: { transmission: add[m.id] || "automatic", quantity: 1 } }), "Unit ditambah")}>+ Tambah mobil</button>
      </div>
    </div>)}
  </>;
}

/* ───────── Pemilik: sopir (dengan foto) ───────── */
function Drivers({ act }) {
  const [list, reload] = useApi("/owner/drivers");
  const [f, setF] = useState({ name: "", phone: "", photo_url: "", notes: "" });
  const run = (fn, ok) => act(async () => { await fn(); reload(); }, ok);
  const patch = (d, body, ok) => run(() => api(`/owner/drivers/${d.id}`, { method: "PATCH", body }), ok);
  return <>
    <div className="adm-card"><h3>Tambah sopir baru</h3>
      <div className="adm-grid">
        <Field label="Nama sopir"><input {...inp(f, setF, "name")} /></Field>
        <Field label="No. HP (opsional)"><input {...inp(f, setF, "phone")} placeholder="0812xxxxxxxx" /></Field>
        <Field label="Catatan (opsional)"><input {...inp(f, setF, "notes")} /></Field>
      </div>
      <div style={{ margin: "12px 0" }}><ImagePicker round value={f.photo_url} onChange={(u) => setF((x) => ({ ...x, photo_url: u }))} folder="drivers" act={act} label="Foto sopir" /></div>
      <button onClick={() => run(async () => {
        await api("/owner/drivers", { method: "POST", body: { name: f.name.trim(), phone: f.phone.trim() || null, photo_url: f.photo_url || null, notes: f.notes.trim() || null } });
        setF({ name: "", phone: "", photo_url: "", notes: "" });
      }, "Sopir ditambahkan")}>Simpan sopir</button>
    </div>
    <div className="adm-card"><h3>Daftar sopir</h3>
      <table><thead><tr><th>Foto</th><th>Nama</th><th>No. HP</th><th>Status</th><th></th></tr></thead>
        <tbody>{(list || []).map((d) => <tr key={d.id}>
          <td><ImagePicker round value={d.photo_url} folder="drivers" act={act} label="Foto" onChange={(url) => patch(d, { photo_url: url }, "Foto sopir diganti")} /></td>
          <td>{d.name}{d.notes ? <><br /><small>{d.notes}</small></> : null}</td><td>{d.phone || "—"}</td><td>{d.is_active ? "aktif" : "nonaktif"}</td>
          <td><button className="ghost sm" onClick={() => { const v = window.prompt("No. HP sopir (kosongkan untuk menghapus):", d.phone || ""); if (v !== null) patch(d, { phone: v.trim() || null }, "No. HP disimpan"); }}>Ubah HP</button>{" "}
            <button className="ghost sm" onClick={() => patch(d, { is_active: !d.is_active }, d.is_active ? "Sopir dinonaktifkan" : "Sopir diaktifkan")}>{d.is_active ? "Nonaktifkan" : "Aktifkan"}</button>{" "}
            <button className="danger sm" onClick={() => window.confirm(`Hapus sopir ${d.name}? (Bila sudah punya riwayat booking, cukup nonaktifkan.)`) && run(() => api(`/owner/drivers/${d.id}`, { method: "DELETE" }), "Sopir dihapus")}>Hapus</button></td>
        </tr>)}</tbody></table>
    </div>
  </>;
}

/* ───────── Pemilik: pengaturan kontak website ───────── */
const SETTING_FIELDS = [
  ["whatsapp_number", "Nomor WhatsApp (format 62…, tanpa + / 0)"], ["phone_display", "Nomor tampilan (mis. 0821-6250-3778)"],
  ["instagram", "Instagram (tanpa @)"], ["tiktok", "TikTok"], ["city", "Kota"], ["brand", "Nama usaha"],
  ["address", "Alamat"], ["opening_hours", "Jam buka"], ["maps_url", "Link Google Maps"]
];
function Settings({ act }) {
  const [info, reload] = useApi("/info");
  const [f, setF] = useState(null);
  useEffect(() => { if (info?.contact) setF(Object.fromEntries(SETTING_FIELDS.map(([k]) => [k, info.contact[k] ?? ""]))); }, [info]);
  if (!f) return <div className="adm-card">Memuat…</div>;
  return <div className="adm-card"><h3>Kontak & informasi website</h3>
    <p style={{ color: "#8896a9", fontSize: 11, marginTop: 0 }}>Perubahan di sini langsung dipakai tombol WhatsApp, footer, dan chatbot di website pelanggan.</p>
    <div className="adm-grid">{SETTING_FIELDS.map(([k, l]) => <Field key={k} label={l}><input {...inp(f, setF, k)} /></Field>)}</div>
    <button style={{ marginTop: 14 }} onClick={() => act(async () => { await api("/owner/settings", { method: "PATCH", body: f }); reload(); }, "Pengaturan disimpan")}>Simpan pengaturan</button>
  </div>;
}

/* ───────── Pemilik: pengguna & laporan ───────── */
function Users({ act }) {
  const [users, reload] = useApi("/owner/users");
  const [f, setF] = useState({ username: "", full_name: "", password: "" });
  const run = (fn, ok) => act(async () => { await fn(); reload(); }, ok);
  return <div className="adm-card"><h3>Akses pengguna website</h3>
    <table><thead><tr><th>Username</th><th>Nama</th><th>Peran</th><th>Aktif</th><th>Login terakhir</th><th></th></tr></thead>
      <tbody>{(users || []).map((u) => <tr key={u.id}><td>{u.username}</td><td>{u.full_name}</td><td>{u.role}</td><td>{u.is_active ? "ya" : "tidak"}</td>
        <td>{u.last_login_at ? new Date(u.last_login_at).toLocaleString("id-ID") : "—"}</td>
        <td>{u.role === "admin" && <>
          <button className="ghost sm" onClick={() => run(() => api(`/owner/users/${u.id}`, { method: "PATCH", body: { is_active: !u.is_active } }), u.is_active ? "Admin dinonaktifkan" : "Admin diaktifkan")}>{u.is_active ? "Nonaktifkan" : "Aktifkan"}</button>{" "}
          <button className="ghost sm" onClick={() => { const p = window.prompt("Password baru (min 10, huruf+angka):"); if (p) run(() => api(`/owner/users/${u.id}`, { method: "PATCH", body: { new_password: p } }), "Password direset"); }}>Reset password</button></>}</td></tr>)}</tbody></table>
    <h3 style={{ marginTop: 18 }}>Tambah admin</h3>
    <div className="adm-grid">
      <Field label="Username"><input {...inp(f, setF, "username")} /></Field><Field label="Nama"><input {...inp(f, setF, "full_name")} /></Field>
      <Field label="Password awal"><input type="password" {...inp(f, setF, "password")} /></Field>
      <button onClick={() => run(async () => { await api("/owner/users", { method: "POST", body: f }); setF({ username: "", full_name: "", password: "" }); }, "Admin dibuat")}>Buat admin</button>
    </div>
  </div>;
}

function Report({ act }) {
  const now = new Date(), first = iso(new Date(now.getFullYear(), now.getMonth(), 1)), last = iso(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const [r, setR] = useState({ from: first, to: last });
  const [data, setData] = useState(null);
  const [exp, reloadExp] = useApi("/owner/expenses");
  const [e, setE] = useState({ category: "bbm", amount: "", expense_date: iso(now), description: "" });
  const load = useCallback(() => api(`/owner/reports/summary?from=${r.from}&to=${r.to}`).then((x) => setData(x.data)).catch(() => {}), [r.from, r.to]);
  useEffect(() => { load(); }, [load]);
  const K = ({ t, v }) => <div><small>{t}</small><b>{v}</b></div>;
  return <>
    <div className="adm-card"><h3>Keuntungan</h3>
      <div className="adm-grid" style={{ maxWidth: 480, marginBottom: 14 }}><Field label="Dari"><input type="date" {...inp(r, setR, "from")} /></Field><Field label="Sampai"><input type="date" {...inp(r, setR, "to")} /></Field></div>
      {data && <><div className="adm-kpi"><K t="Booking" v={data.bookings} /><K t="Pendapatan" v={rp(data.revenue)} /><K t="Sudah diterima" v={rp(data.received)} /><K t="Belum dibayar" v={rp(data.outstanding)} />
        <K t="Upah sopir" v={rp(data.driver_payout)} /><K t="Pengeluaran" v={rp(data.expenses)} /><K t="KEUNTUNGAN" v={rp(data.profit)} /></div>
        <table style={{ marginTop: 14 }}><thead><tr><th>Mobil</th><th>Booking</th><th>Pendapatan</th></tr></thead><tbody>{data.by_model.map((m) => <tr key={m.name}><td>{m.name}</td><td>{m.bookings}</td><td>{rp(m.revenue)}</td></tr>)}</tbody></table></>}
    </div>
    <div className="adm-card"><h3>Pengeluaran (BBM, servis, dll)</h3>
      <div className="adm-grid">
        <Field label="Kategori"><select {...inp(e, setE, "category")}>{["bbm", "servis", "cuci", "pajak_asuransi", "denda", "lainnya"].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Jumlah (Rp)"><input type="number" {...inp(e, setE, "amount")} /></Field><Field label="Tanggal"><input type="date" {...inp(e, setE, "expense_date")} /></Field>
        <Field label="Keterangan"><input {...inp(e, setE, "description")} /></Field>
        <button onClick={() => act(async () => { await api("/owner/expenses", { method: "POST", body: { ...e, amount: +e.amount, description: e.description || null } }); reloadExp(); load(); }, "Pengeluaran dicatat")}>Catat</button>
      </div>
      <table style={{ marginTop: 14 }}><tbody>{(exp || []).slice(0, 15).map((x) => <tr key={x.id}><td>{x.expense_date}</td><td>{x.category}</td><td>{rp(x.amount)}</td><td>{x.description}</td>
        <td><button className="danger sm" onClick={() => act(async () => { await api(`/owner/expenses/${x.id}`, { method: "DELETE" }); reloadExp(); load(); }, "Dihapus")}>Hapus</button></td></tr>)}</tbody></table>
    </div>
  </>;
}

/* ───────── Shell ───────── */
export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  const [tab, setTab] = useState("kalender");
  const [msg, setMsg] = useState(null);
  const refresh = () => api("/auth/me").then((r) => setUser(r.user)).catch(() => setUser(null));
  useEffect(() => { refresh(); }, []);
  const act = async (fn, ok) => { try { await fn(); setMsg({ ok }); } catch (e) { setMsg({ err: e.message }); if (e.status === 401) setUser(null); } setTimeout(() => setMsg(null), 6000); };
  const logout = async () => { await api("/auth/logout", { method: "POST" }); setUser(null); };

  if (user === undefined) return <div className="adm" />;
  if (!user) return <div className="adm"><Login onDone={setUser} /></div>;
  if (user.must_change_password) return <div className="adm"><ChangePw onDone={refresh} /></div>;

  const owner = user.role === "owner";
  const tabs = [["kalender", "Kalender"], ["booking", "Booking"], ["mobil", "Mobil"], ...(owner ? [["sopir", "Sopir"], ["laporan", "Keuntungan"], ["pengaturan", "Pengaturan"], ["pengguna", "Pengguna"]] : [])];
  return <div className="adm">
    <div className="adm-bar"><b>RTR Panel {owner ? "Pemilik" : "Admin"}</b>
      <div className="adm-tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      <span className="sp" /><span>{user.full_name}</span><button className="ghost" onClick={logout}>Keluar</button></div>
    <div className="adm-main">
      {msg && <div className={"adm-msg " + (msg.err ? "err" : "ok")}>{msg.err || msg.ok}</div>}
      {tab === "kalender" && <Calendar act={act} />}
      {tab === "booking" && <Bookings act={act} user={user} />}
      {tab === "mobil" && <Cars act={act} user={user} />}
      {owner && tab === "sopir" && <Drivers act={act} />}
      {owner && tab === "pengaturan" && <Settings act={act} />}
      {owner && tab === "laporan" && <Report act={act} />}
      {owner && tab === "pengguna" && <Users act={act} />}
    </div>
  </div>;
}
