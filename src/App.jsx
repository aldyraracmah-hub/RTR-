import React, { useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, NavLink, useParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, CarFront, Check, ChevronDown,
  CircleHelp, Clock3, Fuel, Gauge, Headphones, Instagram, MapPin, Menu,
  MessageCircle, ShieldCheck, SlidersHorizontal, Users, X, Zap
} from "lucide-react";
import { formatRupiah, mapCar, FALLBACK_IMG } from "./data/cars";
import { useSite, waUrl } from "./data/SiteContext";
import { api } from "./admin/api";
import ChatAssistant from "./components/ChatAssistant";
import AvailabilityCalendar from "./components/AvailabilityCalendar";

// Nomor WhatsApp diambil dari backend (site_settings) — pemilik bisa menggantinya lewat dashboard.
function WhatsAppLink({ children, message, className = "btn btn-primary" }) {
  const { contact } = useSite();
  const url = waUrl(contact.whatsapp_number, message || "Halo RTR, saya ingin bertanya mengenai rental mobil.");
  return <a className={className} href={url} target="_blank" rel="noreferrer">{children}</a>;
}

const fmtDate = (s) => new Date(`${s}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

// Tampilan sementara saat data mobil dimuat / gagal dimuat dari backend.
function DataState({ children }) {
  const { loading, error, reload, cars } = useSite();
  if (loading && !cars.length) return <div className="data-state">Memuat data mobil…</div>;
  if (error && !cars.length) return <div className="data-state">
    <p>Data mobil belum bisa dimuat. {error}</p>
    <button className="btn btn-primary" onClick={reload}>Coba lagi</button>
  </div>;
  return children;
}

function Logo() {
  return <Link to="/" className="brand" aria-label="RTR Ramz Tour Rentcar - beranda">
    <img className="brand-logo" src="/images/rtr-logo.png" alt="RTR Ramz Tour Rentcar" />
  </Link>;
}

function Header() {
  const [open, setOpen] = useState(false);
  return <header className="header">
    <div className="container nav-wrap">
      <Logo />
      <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Buka navigasi">{open ? <X /> : <Menu />}</button>
      <nav className={open ? "nav open" : "nav"}>
        <NavLink to="/" onClick={() => setOpen(false)}>Beranda</NavLink>
        <NavLink to="/armada" onClick={() => setOpen(false)}>Pilihan Mobil</NavLink>
        <a href="/#layanan" onClick={() => setOpen(false)}>Layanan</a>
        <a href="/#tentang" onClick={() => setOpen(false)}>Tentang Kami</a>
        <WhatsAppLink className="btn btn-nav" message="Halo RTR, saya ingin konsultasi rental mobil.">Hubungi Kami <ArrowUpRight size={16}/></WhatsAppLink>
      </nav>
    </div>
  </header>;
}

function Footer() {
  const { contact: c } = useSite();
  const ig = (c.instagram || "").replace(/^@/, "");
  return <footer className="footer">
    <div className="container footer-top">
      <div><Logo/><p className="footer-desc">Teman perjalanan Anda. Rental mobil praktis untuk kebutuhan harian, keluarga, bisnis, dan wisata.</p></div>
      <div><h4>Navigasi</h4><Link to="/">Beranda</Link><Link to="/armada">Pilihan Mobil</Link><a href="/#layanan">Layanan</a></div>
      <div><h4>Hubungi Kami</h4>{c.maps_url ? <a href={c.maps_url} target="_blank" rel="noreferrer"><MapPin size={15}/> {c.address || c.city}</a> : <p><MapPin size={15}/> {c.address || c.city}</p>}{c.opening_hours && <p><Clock3 size={15}/> {c.opening_hours}</p>}{c.phone_display && <p><MessageCircle size={15}/> {c.phone_display}</p>}{ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer"><Instagram size={15}/> @{ig}</a>}</div>
    </div>
    <div className="container copyright"><span>© {new Date().getFullYear()} {c.brand || "RTR — Ramz Tour Rentcar"}</span><span>Dibuat untuk perjalanan yang lebih mudah. · <Link to="/admin">Login Staf</Link></span></div>
  </footer>;
}

function CarCard({ car }) {
  return <article className="car-card">
    <Link to={`/booking/${car.id}`} className="car-image-wrap">
      <img src={car.image} alt={car.name} loading="lazy" onError={(e) => {e.currentTarget.style.opacity = 0.15;}}/>
      {car.tag && <span className="car-tag">{car.tag}</span>}
      <span className="image-arrow"><ArrowUpRight size={18}/></span>
    </Link>
    <div className="car-info">
      <div className="car-category">{car.category}</div>
      <h3>{car.name}</h3>
      <div className="specs">
        <span><Users size={15}/>{car.seats} Kursi</span>
        <span><Gauge size={15}/>{car.transmission}</span>
        <span><Fuel size={15}/>{car.fuel}</span>
      </div>
      <div className="car-bottom">
        <div><small>Mulai dari</small><strong>{car.price ? formatRupiah(car.price) : "Hubungi kami"}</strong><small>{car.priceUnit === "per_trip" || !car.price ? "/ perjalanan" : "/ hari"}</small></div>
        <Link className="btn btn-outline btn-small" to={`/booking/${car.id}`}>Pilih Mobil <ArrowRight size={15}/></Link>
      </div>
    </div>
  </article>;
}

function Home() {
  const { cars, contact } = useSite();
  const featured = cars.slice(0, 5);
  const heroImg = cars[0]?.image || FALLBACK_IMG;
  const aboutImg = (cars[1] || cars[0])?.image || FALLBACK_IMG;
  return <>
    <section className="hero">
      <div className="hero-orb orb-one"/><div className="hero-orb orb-two"/>
      <div className="container hero-grid">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line"/> RENTAL MOBIL • MEDAN</div>
          <h1>Perjalanan anda <em>dimulai</em> dari sini.</h1>
          <p>Temukan mobil yang tepat untuk perjalanan anda. Pilih mobil, tentukan jadwal, dan pesan langsung melalui WhatsApp.</p>
          <div className="hero-actions"><Link to="/armada" className="btn btn-primary">Jelajahi Mobil <ArrowRight size={18}/></Link><a href="#tentang" className="btn btn-ghost">Kenali RTR</a></div>
          <div className="hero-trust"><div className="avatar-stack"><b>R</b><b>T</b><b>R</b></div><span><strong>Partner perjalanan Anda</strong><small>Praktis • Nyaman • Terpercaya</small></span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo"><img src={heroImg} alt="Mobil untuk perjalanan"/></div>
          <div className="floating-card"><span className="float-icon"><ShieldCheck size={21}/></span><span><strong>Siap menemani</strong><small>Perjalanan Anda berikutnya</small></span><Check size={18} className="float-check"/></div>
          <div className="hero-number"><strong>RTR</strong><small>RAMZ TOUR RENTCAR</small></div>
        </div>
      </div>
      <div className="container hero-bottom"><span><MapPin size={16}/> Berbasis di {contact.city || "Medan, Sumatera Utara"}</span><span>Scroll untuk menjelajah <span className="scroll-dot"/></span></div>
    </section>

    <section className="quick-search">
      <div className="container quick-card">
        <div className="quick-intro"><span className="section-kicker">MULAI PERJALANAN</span><h3>Sudah tahu mau ke mana?</h3><p>Temukan mobil yang sesuai kebutuhanmu.</p></div>
        <div className="quick-options"><Link to="/armada" className="quick-option"><span><CarFront/></span><b>Lihat semua mobil</b><ArrowUpRight size={18}/></Link><WhatsAppLink className="quick-option" message="Halo RTR, saya ingin dibantu memilih mobil rental."><span><MessageCircle/></span><b>Konsultasi dengan admin</b><ArrowUpRight size={18}/></WhatsAppLink></div>
      </div>
    </section>

    <section className="section fleet-section">
      <div className="container">
        <div className="section-heading"><div><span className="section-kicker">PILIHAN ARMADA</span><h2>Mobil yang pas untuk<br/><em>setiap cerita perjalanan.</em></h2></div><Link to="/armada" className="text-link">Lihat semua armada <ArrowUpRight size={17}/></Link></div>
        <DataState><div className="car-grid">{featured.map(car => <CarCard key={car.id} car={car}/>)}</div></DataState>
      </div>
    </section>

    <section className="services-section" id="layanan">
      <div className="container">
        <div className="section-heading light"><div><span className="section-kicker">FLEKSIBEL SESUAI KEBUTUHAN</span><h2>Satu perjalanan,<br/><em>banyak kemungkinan.</em></h2></div><p>Apapun tujuan Anda, kami bantu siapkan pilihan perjalanan yang lebih nyaman.</p></div>
        <div className="service-grid">
          <div className="service-card"><span className="service-icon"><KeyIcon/></span><small>01 / MANDIRI</small><h3>Lepas Kunci</h3><p>Lebih bebas mengatur waktu dan rute perjalanan Anda sendiri.</p></div>
          <div className="service-card featured-service"><span className="service-icon"><CarFront/></span><small>02 / PRAKTIS</small><h3>Dengan Driver</h3><p>Nikmati perjalanan tanpa perlu fokus menyetir. Biar kami yang bantu.</p></div>
          <div className="service-card"><span className="service-icon"><CalendarDays/></span><small>03 / DURASI</small><h3>Harian hingga Bulanan</h3><p>Pilih durasi sewa sesuai agenda, dari kebutuhan singkat hingga panjang.</p></div>
        </div>
      </div>
    </section>

    <section className="section about-section" id="tentang">
      <div className="container about-grid">
        <div className="about-art"><div className="about-image"><img src={aboutImg} alt="Detail kendaraan"/></div><div className="about-stamp">YOUR<br/>JOURNEY<br/>MATTERS.</div></div>
        <div className="about-copy"><span className="section-kicker">KENALI RTR</span><h2>Lebih dari sekadar<br/><em>rental mobil.</em></h2><p>RTR (Ramz Tour Rentcar) hadir untuk membantu kebutuhan transportasi pribadi, keluarga, maupun wisata. Kami menyediakan pilihan sewa mobil lepas kunci dan dengan sopir, dengan proses pemesanan yang praktis.</p><div className="about-points"><span><Check/> Pilihan mobil beragam</span><span><Check/> Pemesanan praktis via WhatsApp</span><span><Check/> Pilihan durasi fleksibel</span></div><WhatsAppLink message="Halo RTR, saya ingin mengetahui informasi layanan rental mobil." className="btn btn-primary">Tanya layanan kami <ArrowRight size={17}/></WhatsAppLink></div>
      </div>
    </section>

    <section className="cta-section"><div className="container cta-inner"><div><span className="section-kicker">SIAP BERANGKAT?</span><h2>Perjalanan berikutnya<br/>dimulai dari <em>RTR.</em></h2></div><WhatsAppLink className="btn btn-white" message="Halo RTR, saya ingin melakukan pemesanan mobil.">Hubungi Admin <ArrowUpRight size={18}/></WhatsAppLink></div></section>
  </>;
}

function Fleet() {
  const { cars } = useSite();
  const [category, setCategory] = useState("Semua");
  const categories = ["Semua", ...new Set(cars.map(c => c.category))];
  const visible = category === "Semua" ? cars : cars.filter(c => c.category === category);
  return <main className="inner-page">
    <section className="page-hero"><div className="container"><span className="section-kicker">GARASI RTR</span><h1>Temukan teman<br/><em>perjalananmu.</em></h1><p>Pilih mobil sesuai kebutuhan, lalu atur jadwal perjalananmu.</p></div></section>
    <section className="section fleet-section"><div className="container">
      <div className="fleet-toolbar"><div><span className="section-kicker">KATALOG MOBIL</span><h2>Semua pilihan mobil</h2></div><div className="filter-label"><SlidersHorizontal size={17}/> Filter kategori</div></div>
      <div className="filter-pills">{categories.map(c => <button key={c} className={category === c ? "filter-pill active" : "filter-pill"} onClick={() => setCategory(c)}>{c}</button>)}</div>
      <DataState><div className="car-grid">{visible.map(car => <CarCard key={car.id} car={car}/>)}</div></DataState>
      <div className="note-box"><CircleHelp size={19}/><p><strong>Butuh rekomendasi?</strong> Hubungi admin untuk membantu memilih mobil dan mendapatkan informasi harga perjalanan.</p><WhatsAppLink className="text-link" message="Halo RTR, bantu rekomendasikan mobil untuk perjalanan saya.">Tanya admin <ArrowUpRight size={16}/></WhatsAppLink></div>
    </div></section>
  </main>;
}

function Booking() {
  const { id } = useParams();
  const { contact } = useSite();
  const [detail, setDetail] = useState(null);      // data mobil dari GET /api/cars/:slug
  const [status, setStatus] = useState("loading"); // loading | ok | notfound | error
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [service, setService] = useState("self_drive");
  const [area, setArea] = useState("in_city");
  const [trans, setTrans] = useState("");
  const [guarantee, setGuarantee] = useState("motor");
  const [nik, setNik] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [quote, setQuote] = useState(null);        // hasil POST /api/quote
  const [quoteErr, setQuoteErr] = useState("");
  const [calDays, setCalDays] = useState({});       // data kalender ketersediaan (per tanggal & transmisi)

  useEffect(() => {
    let live = true;
    setStatus("loading");
    api(`/cars/${encodeURIComponent(id)}`)
      .then((r) => {
        if (!live) return;
        setDetail(r.data);
        setService(r.data.driver_required ? "with_driver" : "self_drive");
        setStatus("ok");
      })
      .catch((e) => live && setStatus(e.status === 404 ? "notfound" : "error"));
    return () => { live = false; };
  }, [id]);

  const car = useMemo(() => detail && mapCar({
    ...detail,
    transmissions: (detail.stock || []).map((s) => s.transmission),
    total_units: (detail.stock || []).reduce((n, s) => n + s.units, 0)
  }), [detail]);

  const withDriver = service === "with_driver";
  const needsArea = withDriver && car && !car.driverIncluded;
  const rangeOk = start && end && end >= start;
  const terms = detail?.terms?.[service];
  const driverFee = detail?.driver_fees?.[area];

  // Harga & ketersediaan dihitung oleh backend (POST /api/quote) — satu aturan harga untuk web & dashboard.
  useEffect(() => {
    if (status !== "ok" || !rangeOk) { setQuote(null); setQuoteErr(""); return; }
    let live = true;
    const t = setTimeout(() => {
      api("/quote", { method: "POST", body: {
        car_slug: id, start_date: start, end_date: end, service,
        area: needsArea ? area : undefined, transmission: trans || undefined
      } })
        .then((r) => { if (live) { setQuote(r.data); setQuoteErr(""); } })
        .catch((e) => { if (live) { setQuote(null); setQuoteErr(e.message); } });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [status, id, start, end, service, area, needsArea, trans, rangeOk]);

  // Transmisi yang habis di salah satu tanggal pilihan -> tombolnya dinonaktifkan.
  const soldOutTrans = useMemo(() => {
    const out = new Set();
    if (!start) return out;
    const last = end || start;
    for (let t = Date.parse(start); t <= Date.parse(last); t += 86400000) {
      const d = new Date(t).toISOString().slice(0, 10);
      (calDays[d]?.by_transmission || []).forEach((x) => { if (x.available === 0) out.add(x.transmission); });
    }
    return out;
  }, [calDays, start, end]);

  useEffect(() => { if (trans && soldOutTrans.has(trans)) setTrans(""); }, [soldOutTrans, trans]);

  const q = quote?.quote;
  const days = q?.days ?? (rangeOk ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1 : 0);
  const isDeposit = service === "self_drive" && guarantee === "deposit";
  const depositAmount = detail?.terms?.self_drive?.deposit_amount;

  const formattedTotal = useMemo(() => {
    if (!q || !days) return "—";
    if (q.price_on_request) return "Hubungi admin";
    return isDeposit ? `${formatRupiah(q.total)} + deposit` : formatRupiah(q.total);
  }, [q, days, isDeposit]);

  if (status === "loading") return <main className="inner-page"><div className="container data-state">Memuat data mobil…</div></main>;
  if (status === "error") return <main className="inner-page"><div className="container data-state"><p>Data mobil belum bisa dimuat. Coba lagi sebentar.</p><Link className="btn btn-primary" to="/armada">Kembali ke mobil</Link></div></main>;
  if (status === "notfound" || !car) {
    return (
      <main className="inner-page">
        <div className="container not-found">
          <h1>Mobil tidak ditemukan</h1>
          <Link className="btn btn-primary" to="/armada">Kembali ke mobil</Link>
        </div>
      </main>
    );
  }

  const serviceLabel = withDriver ? "Dengan driver" : "Lepas kunci";
  const unitLabel = car.priceUnit === "per_trip" || !car.price ? "per perjalanan" : "per hari";

  const submit = (e) => {
    e.preventDefault();
    if (!rangeOk) return setError("Pilih tanggal mulai dan selesai yang valid.");
    if (!name.trim() || !phone.trim()) return setError("Lengkapi nama dan nomor WhatsApp Anda.");
    if (withDriver && !/^\d{16}$/.test(nik.trim())) return setError("No. KTP (NIK) harus 16 digit angka.");
    if (!contact.whatsapp_number) return setError("Nomor WhatsApp admin belum tersedia. Coba muat ulang halaman.");

    const priceText = !q || q.price_on_request
      ? (isDeposit ? "Konfirmasi harga + deposit dengan admin" : "Konfirmasi harga dengan admin")
      : isDeposit ? `${formatRupiah(q.total)} + deposit` : formatRupiah(q.total);

    const serviceDetail = withDriver
      ? [
          ...(needsArea ? [`Rute: ${area === "in_city" ? "Dalam kota" : "Luar kota"}`] : []),
          `No. KTP: ${nik.trim()}`
        ]
      : [
          `Jaminan: ${isDeposit ? "Deposit (nominal dibicarakan via chat dengan admin)" : "KTP + Motor"}`,
          "Ketentuan: Berlaku aturan denda sesuai kesepakatan sewa"
        ];

    const message = [
      "Halo Admin RTR, saya ingin melakukan pemesanan mobil.",
      "",
      `Nama: ${name}`,
      `Nomor WhatsApp: ${phone}`,
      `Mobil: ${car.name}${trans ? ` (${trans === "manual" ? "Manual" : "Matic"})` : ""}`,
      `Tanggal mulai: ${start}`,
      `Tanggal selesai: ${end}`,
      `Durasi: ${days} hari`,
      `Layanan: ${serviceLabel}`,
      ...serviceDetail,
      `Estimasi biaya: ${priceText}`,
      note ? `Catatan: ${note}` : ""
    ].filter(Boolean).join("\n");

    window.open(waUrl(contact.whatsapp_number, message), "_blank", "noopener,noreferrer");
  };

  const touch = (fn) => (e) => { fn(e.target.value); setError(""); };

  return (
    <main className="inner-page booking-page">
      <div className="container breadcrumb">
        <Link to="/">Beranda</Link><span>/</span>
        <Link to="/armada">Mobil</Link><span>/</span>
        <b>Pemesanan</b>
      </div>

      <div className="container booking-layout">
        <div className="booking-main">
          <span className="section-kicker">FORM PEMESANAN</span>
          <h1>Atur perjalanan<br /><em>versi Anda.</em></h1>
          <p className="booking-lead">
            Isi detail di bawah ini. Kami akan meneruskan ringkasan pesanan ke WhatsApp admin RTR.
          </p>

          <form className="booking-form" onSubmit={submit}>
            {/* 01. Jadwal */}
            <div className="form-section">
              <div className="form-title">
                <span>01</span>
                <div>
                  <h3>Jadwal perjalanan</h3>
                  <p>Kapan Anda membutuhkan mobil?</p>
                </div>
              </div>
              <AvailabilityCalendar
                slug={id}
                transmission={trans || undefined}
                onDays={setCalDays}
                start={start}
                end={end}
                onChange={(a, b) => { setStart(a); setEnd(b); setError(""); }}
              />
              <div className="cal-selected">
                <span><small>Mulai</small><b>{start ? fmtDate(start) : "—"}</b></span>
                <span><small>Selesai</small><b>{end ? fmtDate(end) : "—"}</b></span>
              </div>
              {days > 0 && (
                <div className="duration-hint">
                  <Clock3 size={16} /> Durasi sewa: <strong>{days} hari</strong>
                </div>
              )}
              {quote && !quote.is_available && (
                <div className="avail-note warn">Tanggal ini sudah penuh untuk mobil ini{trans ? " (transmisi pilihan Anda)" : ""}. Coba tanggal lain atau tanya admin.</div>
              )}
              {quote?.is_available && (
                <div className="avail-note ok"><Check size={15} /> Tersedia ({quote.available_units} unit kosong pada tanggal ini)</div>
              )}
              {quoteErr && <div className="avail-note warn">{quoteErr}</div>}
            </div>

            {/* 02. Jenis Layanan & Jaminan */}
            <div className="form-section">
              <div className="form-title">
                <span>02</span>
                <div>
                  <h3>Pilih jenis layanan</h3>
                  <p>Sesuaikan dengan gaya perjalanan Anda.</p>
                </div>
              </div>

              <div className="service-choices">
                {!car.driverRequired && (
                  <button type="button" className={service === "self_drive" ? "choice selected" : "choice"} onClick={() => { setService("self_drive"); setError(""); }}>
                    <KeyIcon />
                    <b>Lepas kunci</b>
                    <small>Anda menyetir sendiri</small>
                    {service === "self_drive" && <Check className="choice-check" />}
                  </button>
                )}
                <button type="button" className={service === "with_driver" ? "choice selected" : "choice"} onClick={() => { setService("with_driver"); setError(""); }}>
                  <CarFront />
                  <b>Dengan driver</b>
                  <small>{car.driverRequired ? "Unit ini wajib memakai sopir" : "Perjalanan bersama sopir"}</small>
                  {service === "with_driver" && <Check className="choice-check" />}
                </button>
              </div>

              {car.transmissions.length > 1 && (
                <div className="terms-box">
                  <strong>Transmisi:</strong>
                  <div className="guarantee-choices">
                    <button type="button" className={trans === "" ? "guarantee-pill active" : "guarantee-pill"} onClick={() => setTrans("")}><b>Bebas</b><small>Manual atau matic, sesuai ketersediaan</small></button>
                    {car.transmissions.map((t) => {
                      const out = soldOutTrans.has(t);
                      return <button key={t} type="button" disabled={out} className={(trans === t ? "guarantee-pill active" : "guarantee-pill") + (out ? " sold-out" : "")} onClick={() => setTrans(t)}><b>{t === "manual" ? "Manual" : "Matic"}</b>{out && <small>Habis di tanggal pilihan</small>}</button>;
                    })}
                  </div>
                </div>
              )}

              {!withDriver ? (
                <div className="terms-box">
                  <strong>Pilih Jaminan Lepas Kunci:</strong>
                  <div className="guarantee-choices">
                    <button type="button" className={guarantee === "motor" ? "guarantee-pill active" : "guarantee-pill"} onClick={() => setGuarantee("motor")}>
                      <b>KTP + Motor</b>
                      <small>Menyerahkan dokumen KTP & unit motor</small>
                    </button>
                    <button type="button" className={guarantee === "deposit" ? "guarantee-pill active" : "guarantee-pill"} onClick={() => setGuarantee("deposit")}>
                      <b>Deposit (Tidak ada motor)</b>
                      <small>{depositAmount ? `Deposit ${formatRupiah(depositAmount)}` : "Nominal deposit dibicarakan via chat dengan admin"}</small>
                    </button>
                  </div>
                  {terms?.requirements?.length > 0 && <ul className="terms-list">{terms.requirements.map((r) => <li key={r}>{r}</li>)}</ul>}
                  <p className="terms-note">
                    * {terms?.late_fee_per_hour ? `Denda keterlambatan ${formatRupiah(terms.late_fee_per_hour)}/jam. ` : ""}Berlaku ketentuan denda sesuai aturan sewa RTR.
                  </p>
                </div>
              ) : (
                <div className="terms-box">
                  <strong>Syarat Dengan Driver (Tidak Lepas Kunci):</strong>
                  {needsArea && (
                    <div className="guarantee-choices" style={{ marginTop: 10 }}>
                      {[["in_city", "Dalam kota"], ["out_city", "Luar kota"]].map(([k, l]) => (
                        <button key={k} type="button" className={area === k ? "guarantee-pill active" : "guarantee-pill"} onClick={() => setArea(k)}>
                          <b>{l}</b><small>+ {formatRupiah(detail.driver_fees?.[k] ?? 0)} / paket 12 jam</small>
                        </button>
                      ))}
                    </div>
                  )}
                  <label style={{ marginTop: "10px", marginBottom: 0 }}>
                    No. KTP (NIK)
                    <input required type="text" inputMode="numeric" maxLength={16} value={nik} onChange={touch(setNik)} placeholder="Masukkan 16 digit NIK KTP Anda" />
                  </label>
                </div>
              )}
            </div>

            {/* 03. Data Pemesan */}
            <div className="form-section">
              <div className="form-title">
                <span>03</span>
                <div>
                  <h3>Data pemesan</h3>
                  <p>Admin akan menghubungi Anda untuk konfirmasi.</p>
                </div>
              </div>
              <div className="form-row">
                <label>
                  Nama lengkap
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Masukkan nama Anda" />
                </label>
                <label>
                  Nomor WhatsApp
                  <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contoh: 0812xxxxxxxx" />
                </label>
              </div>
              <label>
                Catatan tambahan
                <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tujuan perjalanan atau kebutuhan khusus (opsional)" rows="3" />
              </label>
            </div>

            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="btn btn-primary submit-btn">
              Lanjutkan ke WhatsApp <ArrowUpRight size={18} />
            </button>
            <p className="form-disclaimer">
              <ShieldCheck size={15} /> Pemesanan akan dikonfirmasi kembali oleh admin. Harga dan ketersediaan mengikuti konfirmasi admin.
            </p>
          </form>
        </div>

        {/* Ringkasan di Samping */}
        <aside className="booking-aside">
          <div className="summary-card">
            <span className="section-kicker">PILIHAN ANDA</span>
            <img className="summary-image" src={car.image} alt={car.name} />
            <div className="summary-category">{car.category}</div>
            <h3>{car.name}</h3>
            <div className="summary-spec">
              <span><Users size={15} />{car.seats} kursi</span>
              <span><Gauge size={15} />{car.transmission}</span>
            </div>
            <div className="summary-price">
              <small>Harga sewa</small>
              <strong>{car.price ? formatRupiah(car.price) : "Hubungi admin"}</strong>
              <small>{unitLabel}</small>
            </div>
            <div className="summary-total">
              <span>Durasi</span>
              <b>{days ? `${days} hari` : "Belum dipilih"}</b>
            </div>
            <div className="summary-total">
              <span>Jenis layanan</span>
              <b>{serviceLabel}</b>
            </div>
            {!withDriver && (
              <div className="summary-total">
                <span>Jaminan</span>
                <b>{isDeposit ? "Deposit" : "KTP + Motor"}</b>
              </div>
            )}
            {q && !q.price_on_request && q.driver_amount > 0 && (
              <div className="summary-total">
                <span>Biaya sopir ({q.driver_shifts} x 12 jam)</span>
                <b>{formatRupiah(q.driver_amount)}</b>
              </div>
            )}
            <div className="summary-grand">
              <span>Estimasi total</span>
              <strong>{formattedTotal}</strong>
            </div>
            <small className="summary-foot">
              * {isDeposit ? "Nominal deposit akan dikonfirmasi via chat dengan admin. " : ""}
              Estimasi belum termasuk biaya tambahan (jika ada). Harga final dikonfirmasi admin.
            </small>
          </div>

          <div className="help-card">
            <Headphones />
            <div>
              <b>Perlu bantuan?</b>
              <p>Admin kami siap membantu pilihan perjalanan Anda.</p>
              <WhatsAppLink className="text-link" message="Halo RTR, saya butuh bantuan terkait pemesanan.">
                Chat admin <ArrowUpRight size={15} />
              </WhatsAppLink>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function KeyIcon() { return <Zap size={21}/>; }

function FloatingWa() {
  const { contact } = useSite();
  return <a className="floating-wa" href={waUrl(contact.whatsapp_number, "Halo RTR, saya ingin bertanya tentang rental mobil.")} target="_blank" rel="noreferrer" aria-label="Chat WhatsApp"><MessageCircle size={23}/><span>Chat Admin</span></a>;
}

export default function App() {
  return <><Header/><Routes><Route path="/" element={<Home/>}/><Route path="/armada" element={<Fleet/>}/><Route path="/booking/:id" element={<Booking/>}/><Route path="*" element={<Home/>}/></Routes><Footer/><ChatAssistant/><FloatingWa/></>;
}
