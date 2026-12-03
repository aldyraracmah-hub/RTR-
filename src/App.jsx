import React, { useMemo, useState } from "react";
import { Routes, Route, Link, NavLink, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, CarFront, Check, ChevronDown,
  CircleHelp, Clock3, Fuel, Gauge, Headphones, Instagram, MapPin, Menu,
  MessageCircle, ShieldCheck, SlidersHorizontal, Users, X, Zap
} from "lucide-react";
import { cars, formatRupiah } from "./data/cars";
import ChatAssistant from "./components/ChatAssistant";

const WA_NUMBER = "6282162503778";

function WhatsAppLink({ children, message, className = "btn btn-primary" }) {
  const url = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message || "Halo RTR, saya ingin bertanya mengenai rental mobil.")}`;
  return <a className={className} href={url} target="_blank" rel="noreferrer">{children}</a>;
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
  return <footer className="footer">
    <div className="container footer-top">
      <div><Logo/><p className="footer-desc">Teman perjalanan Anda. Rental mobil praktis untuk kebutuhan harian, keluarga, bisnis, dan wisata.</p></div>
      <div><h4>Navigasi</h4><Link to="/">Beranda</Link><Link to="/armada">Pilihan Mobil</Link><a href="/#layanan">Layanan</a></div>
      <div><h4>Hubungi Kami</h4><p><MapPin size={15}/> Medan, Sumatera Utara</p><p><MessageCircle size={15}/> 0821-6250-3778</p><a href="https://instagram.com/RTR_rentcar_medan" target="_blank" rel="noreferrer"><Instagram size={15}/> @RTR_rentcar_medan</a></div>
    </div>
    <div className="container copyright"><span>© {new Date().getFullYear()} RTR — Ramz Tour Rentcar</span><span>Dibuat untuk perjalanan yang lebih mudah.</span></div>
  </footer>;
}

function CarCard({ car }) {
  return <article className="car-card">
    <Link to={`/booking/${car.id}`} className="car-image-wrap">
      <img src={car.image} alt={car.name} onError={(e) => {e.currentTarget.style.opacity = 0.15;}}/>
      <span className="car-tag">{car.tag}</span>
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
        <div><small>Mulai dari</small><strong>{car.price ? formatRupiah(car.price) : "Hubungi kami"}</strong><small>{car.price ? "/ hari" : "/ perjalanan"}</small></div>
        <Link className="btn btn-outline btn-small" to={`/booking/${car.id}`}>Pilih Mobil <ArrowRight size={15}/></Link>
      </div>
    </div>
  </article>;
}

function Home() {
  const featured = cars.slice(0, 5);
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
          <div className="hero-photo"><img src="/images/avanza-veloz.png" alt="Mobil untuk perjalanan"/></div>
          <div className="floating-card"><span className="float-icon"><ShieldCheck size={21}/></span><span><strong>Siap menemani</strong><small>Perjalanan Anda berikutnya</small></span><Check size={18} className="float-check"/></div>
          <div className="hero-number"><strong>RTR</strong><small>RAMZ TOUR RENTCAR</small></div>
        </div>
      </div>
      <div className="container hero-bottom"><span><MapPin size={16}/> Berbasis di Medan, Sumatera Utara</span><span>Scroll untuk menjelajah <span className="scroll-dot"/></span></div>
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
        <div className="car-grid">{featured.map(car => <CarCard key={car.id} car={car}/>)}</div>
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
        <div className="about-art"><div className="about-image"><img src="/images/avanza-all-new.png" alt="Detail kendaraan"/></div><div className="about-stamp">YOUR<br/>JOURNEY<br/>MATTERS.</div></div>
        <div className="about-copy"><span className="section-kicker">KENALI RTR</span><h2>Lebih dari sekadar<br/><em>rental mobil.</em></h2><p>RTR (Ramz Tour Rentcar) hadir untuk membantu kebutuhan transportasi pribadi, keluarga, maupun wisata. Kami menyediakan pilihan sewa mobil lepas kunci dan dengan sopir, dengan proses pemesanan yang praktis.</p><div className="about-points"><span><Check/> Pilihan mobil beragam</span><span><Check/> Pemesanan praktis via WhatsApp</span><span><Check/> Pilihan durasi fleksibel</span></div><WhatsAppLink message="Halo RTR, saya ingin mengetahui informasi layanan rental mobil." className="btn btn-primary">Tanya layanan kami <ArrowRight size={17}/></WhatsAppLink></div>
      </div>
    </section>

    <section className="cta-section"><div className="container cta-inner"><div><span className="section-kicker">SIAP BERANGKAT?</span><h2>Perjalanan berikutnya<br/>dimulai dari <em>RTR.</em></h2></div><WhatsAppLink className="btn btn-white" message="Halo RTR, saya ingin melakukan pemesanan mobil.">Hubungi Admin <ArrowUpRight size={18}/></WhatsAppLink></div></section>
  </>;
}

function Fleet() {
  const [category, setCategory] = useState("Semua");
  const categories = ["Semua", ...new Set(cars.map(c => c.category))];
  const visible = category === "Semua" ? cars : cars.filter(c => c.category === category);
  return <main className="inner-page">
    <section className="page-hero"><div className="container"><span className="section-kicker">GARASI RTR</span><h1>Temukan teman<br/><em>perjalananmu.</em></h1><p>Pilih mobil sesuai kebutuhan, lalu atur jadwal perjalananmu.</p></div></section>
    <section className="section fleet-section"><div className="container">
      <div className="fleet-toolbar"><div><span className="section-kicker">KATALOG MOBIL</span><h2>Semua pilihan mobil</h2></div><div className="filter-label"><SlidersHorizontal size={17}/> Filter kategori</div></div>
      <div className="filter-pills">{categories.map(c => <button key={c} className={category === c ? "filter-pill active" : "filter-pill"} onClick={() => setCategory(c)}>{c}</button>)}</div>
      <div className="car-grid">{visible.map(car => <CarCard key={car.id} car={car}/>)}</div>
      <div className="note-box"><CircleHelp size={19}/><p><strong>Butuh rekomendasi?</strong> Hubungi admin untuk membantu memilih mobil dan mendapatkan informasi harga perjalanan.</p><WhatsAppLink className="text-link" message="Halo RTR, bantu rekomendasikan mobil untuk perjalanan saya.">Tanya admin <ArrowUpRight size={16}/></WhatsAppLink></div>
    </div></section>
  </main>;
}

function Booking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const car = cars.find(c => c.id === id);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [service, setService] = useState("Lepas kunci");
  const [guarantee, setGuarantee] = useState("KTP + Motor");
  const [nik, setNik] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const days = start && end ? Math.max(0, Math.ceil((new Date(end) - new Date(start)) / 86400000)) + 1 : 0;
  const total = car?.price ? car.price * days : null;
  const isDeposit = service === "Lepas kunci" && guarantee === "Deposit";

  const formattedTotal = useMemo(() => {
    if (!total || !days) return "—";
    return isDeposit ? `${formatRupiah(total)} + deposit` : formatRupiah(total);
  }, [total, days, isDeposit]);

  if (!car) {
    return (
      <main className="inner-page">
        <div className="container not-found">
          <h1>Mobil tidak ditemukan</h1>
          <Link className="btn btn-primary" to="/armada">Kembali ke mobil</Link>
        </div>
      </main>
    );
  }

  const submit = (e) => {
    e.preventDefault();
    if (!start || !end || days < 1) return setError("Pilih tanggal mulai dan selesai yang valid.");
    if (!name.trim() || !phone.trim()) return setError("Lengkapi nama dan nomor WhatsApp Anda.");
    if (service === "Dengan driver" && !nik.trim()) return setError("Masukkan No. KTP (NIK) Anda.");

    const priceText = total
      ? isDeposit
        ? `${formatRupiah(total)} + deposit`
        : formatRupiah(total)
      : isDeposit
        ? "Konfirmasi harga + deposit dengan admin"
        : "Konfirmasi harga dengan admin";

    const serviceDetail =
      service === "Lepas kunci"
        ? [
            `Jaminan: ${guarantee === "Deposit" ? "Deposit (nominal dibicarakan via chat dengan admin)" : "KTP + Motor"}`,
            "Ketentuan: Berlaku aturan denda sesuai kesepakatan sewa"
          ]
        : [`No. KTP: ${nik.trim()}`];

    const message = [
      "Halo Admin RTR, saya ingin melakukan pemesanan mobil.",
      "",
      `Nama: ${name}`,
      `Nomor WhatsApp: ${phone}`,
      `Mobil: ${car.name}`,
      `Tanggal mulai: ${start}`,
      `Tanggal selesai: ${end}`,
      `Durasi: ${days} hari`,
      `Layanan: ${service}`,
      ...serviceDetail,
      `Estimasi biaya: ${priceText}`,
      note ? `Catatan: ${note}` : ""
    ].filter(Boolean).join("\n");

    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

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
              <div className="form-row">
                <label>
                  Tanggal mulai
                  <input
                    required
                    type="date"
                    min={new Date().toISOString().split("T")[0]}
                    value={start}
                    onChange={e => { setStart(e.target.value); setError(""); }}
                  />
                </label>
                <label>
                  Tanggal selesai
                  <input
                    required
                    type="date"
                    min={start || new Date().toISOString().split("T")[0]}
                    value={end}
                    onChange={e => { setEnd(e.target.value); setError(""); }}
                  />
                </label>
              </div>
              {days > 0 && (
                <div className="duration-hint">
                  <Clock3 size={16} /> Durasi sewa: <strong>{days} hari</strong>
                </div>
              )}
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
                <button
                  type="button"
                  className={service === "Lepas kunci" ? "choice selected" : "choice"}
                  onClick={() => { setService("Lepas kunci"); setError(""); }}
                >
                  <KeyIcon />
                  <b>Lepas kunci</b>
                  <small>Anda menyetir sendiri</small>
                  {service === "Lepas kunci" && <Check className="choice-check" />}
                </button>

                <button
                  type="button"
                  className={service === "Dengan driver" ? "choice selected" : "choice"}
                  onClick={() => { setService("Dengan driver"); setError(""); }}
                >
                  <CarFront />
                  <b>Dengan driver</b>
                  <small>Perjalanan bersama sopir</small>
                  {service === "Dengan driver" && <Check className="choice-check" />}
                </button>
              </div>

              {/* Opsi Jaminan jika Lepas Kunci */}
              {service === "Lepas kunci" ? (
                <div className="terms-box">
                  <strong>Pilih Jaminan Lepas Kunci:</strong>
                  <div className="guarantee-choices">
                    <button
                      type="button"
                      className={guarantee === "KTP + Motor" ? "guarantee-pill active" : "guarantee-pill"}
                      onClick={() => setGuarantee("KTP + Motor")}
                    >
                      <b>KTP + Motor</b>
                      <small>Menyerahkan dokumen KTP & unit motor</small>
                    </button>

                    <button
                      type="button"
                      className={guarantee === "Deposit" ? "guarantee-pill active" : "guarantee-pill"}
                      onClick={() => setGuarantee("Deposit")}
                    >
                      <b>Deposit (Tidak ada motor)</b>
                      <small>Nominal deposit dibicarakan via chat dengan admin</small>
                    </button>
                  </div>
                  <p className="terms-note">
                    * Berlaku ketentuan denda sesuai aturan sewa RTR.
                  </p>
                </div>
              ) : (
                <div className="terms-box">
                  <strong>Syarat Dengan Driver (Tidak Lepas Kunci):</strong>
                  <label style={{ marginTop: "10px", marginBottom: 0 }}>
                    No. KTP (NIK)
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      maxLength={16}
                      value={nik}
                      onChange={e => { setNik(e.target.value); setError(""); }}
                      placeholder="Masukkan 16 digit NIK KTP Anda"
                    />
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
                  <input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Masukkan nama Anda"
                  />
                </label>
                <label>
                  Nomor WhatsApp
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Contoh: 0812xxxxxxxx"
                  />
                </label>
              </div>
              <label>
                Catatan tambahan
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Tujuan perjalanan atau kebutuhan khusus (opsional)"
                  rows="3"
                />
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
              <small>{car.price ? "per hari" : "per perjalanan"}</small>
            </div>
            <div className="summary-total">
              <span>Durasi</span>
              <b>{days ? `${days} hari` : "Belum dipilih"}</b>
            </div>
            <div className="summary-total">
              <span>Jenis layanan</span>
              <b>{service}</b>
            </div>
            {service === "Lepas kunci" && (
              <div className="summary-total">
                <span>Jaminan</span>
                <b>{guarantee}</b>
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

export default function App() {
  return <><Header/><Routes><Route path="/" element={<Home/>}/><Route path="/armada" element={<Fleet/>}/><Route path="/booking/:id" element={<Booking/>}/><Route path="*" element={<Home/>}/></Routes><Footer/><ChatAssistant/><a className="floating-wa" href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Halo RTR, saya ingin bertanya tentang rental mobil.")}`} target="_blank" rel="noreferrer" aria-label="Chat WhatsApp"><MessageCircle size={23}/><span>Chat Admin</span></a></>;
}