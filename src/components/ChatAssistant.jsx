import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { GoogleGenAI } from "@google/genai";
import { Bot, MessageCircle, Send, Sparkles, X, ArrowUpRight } from "lucide-react";
import { formatRupiah } from "../data/cars";
import { useSite, waUrl } from "../data/SiteContext";

const QUICK_PROMPTS = [
  "Rekomendasi mobil untuk 6 orang",
  "Syarat lepas kunci & driver",
  "Bedanya Innova dan Avanza?",
  "Cara pesan ke WhatsApp"
];

function renderFormattedText(text = "") {
  const normalized = text.replace(/^\s*\*\s+/gm, "• ");
  const parts = normalized.split(/(\*\*.*?\*\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={index}>{part.replace(/\*/g, "")}</React.Fragment>;
  });
}

function buildSystemInstruction(cars, contact) {
  const daftarMobil = cars
    .map(
      (c) =>
        `- ${c.name} (Kategori: ${c.category}, ${c.seats} kursi, Transmisi: ${c.transmission}, BBM: ${c.fuel}) — Harga: ${
          c.price ? `${formatRupiah(c.price)}/hari` : "Dikonfirmasi dengan admin"
        }. Deskripsi: ${c.description}`
    )
    .join("\n");

  return `
Kamu adalah Asisten AI resmi untuk RTR — Ramz Tour Rentcar (rental mobil di Medan, Sumatera Utara).
Jawablah dalam bahasa Indonesia yang ramah, jelas, natural, dan nyambung dengan isi obrolan sebelumnya.

Data Armada RTR:
${daftarMobil}

Ketentuan Layanan RTR:
- Lepas kunci: dokumen (KTP), motor (jika tidak ada motor, pakai deposit yang nominalnya dibicarakan via chat dengan admin), serta ketentuan denda.
- Dengan driver: memerlukan No. KTP (NIK).

Aturan menjawab:
- Jawab sesuai konteks chat user, jumlah penumpang, durasi, atau kebutuhan perjalanan.
- Jangan mengarang harga pasti untuk mobil yang harganya konfirmasi admin (seperti Hiace) dan jangan menjanjikan stok pasti tanpa konfirmasi admin.
- Jika user ingin mulai memesan atau butuh negosiasi/konfirmasi akhir, arahkan ke halaman armada/pemesanan atau WhatsApp admin RTR (${contact.phone_display || "lihat tombol WhatsApp"}).
`.trim();
}

export default function ChatAssistant() {
  const { cars, contact } = useSite();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Halo! Saya Asisten AI RTR. Tanya apa saja soal pilihan mobil, harga, atau syarat sewa—saya bantu jawab sesuai kebutuhanmu."
    }
  ]);

  const chatSessionRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const getChatSession = () => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("VITE_GEMINI_API_KEY belum diisi di file .env");
    }

    if (!chatSessionRef.current) {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { apiVersion: "v1beta" }
      });
      chatSessionRef.current = ai.chats.create({
        model: "gemini-3.5-flash-lite",
        config: {
          systemInstruction: buildSystemInstruction(cars, contact),
          temperature: 0.65
        }
      });
    }

    return chatSessionRef.current;
  };

  const sendMessage = async (customText) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    if (!customText) setInput("");
    setLoading(true);

    try {
      const chat = getChatSession();
      const response = await chat.sendMessage({ message: text });
      const replyText =
        response?.text?.trim() || "Maaf, saya belum bisa memberikan jawaban saat ini.";

      setMessages((prev) => [...prev, { role: "assistant", text: replyText }]);
    } catch (err) {
      console.error("Detail error AI:", err);

      const isMissingKey = String(err?.message || "").includes("VITE_GEMINI_API_KEY");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: isMissingKey
            ? "API key AI belum terpasang di VITE_GEMINI_API_KEY (.env). Isi dulu lalu restart server dev."
            : "Maaf, terjadi kendala saat menghubungi AI. Coba kirim ulang pertanyaanmu atau chat langsung ke admin WhatsApp."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const waHref = waUrl(contact.whatsapp_number, "Halo Admin RTR, saya ingin bertanya lebih lanjut terkait penyewaan mobil.");

  return (
    <div className="ai-widget-left">
      {open && (
        <section className="ai-chat-box" aria-label="Chatbot AI RTR">
          <div className="ai-chat-head">
            <div className="ai-chat-brand">
              <span className="ai-chat-icon">
                <Bot size={18} />
              </span>
              <div>
                <strong>Asisten AI RTR</strong>
                <small>
                  <Sparkles size={11} /> Chatbot AI
                </small>
              </div>
            </div>
            <button
              type="button"
              className="ai-chat-close"
              onClick={() => setOpen(false)}
              aria-label="Tutup chat"
            >
              <X size={18} />
            </button>
          </div>

          <div className="ai-quick-prompts">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item}
                type="button"
                className="ai-chip"
                onClick={() => sendMessage(item)}
                disabled={loading}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="ai-chat-body">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={m.role === "user" ? "ai-bubble ai-user" : "ai-bubble ai-bot"}
              >
                <p>{m.role === "assistant" ? renderFormattedText(m.text) : m.text}</p>
              </div>
            ))}
            {loading && (
              <div className="ai-bubble ai-bot">
                <p>Sedang berpikir...</p>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form className="ai-chat-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ketik pertanyaanmu..."
            />
            <button type="submit" className="ai-send" disabled={loading} aria-label="Kirim">
              <Send size={16} />
            </button>
          </form>

          <div className="ai-chat-actions">
            <Link to="/armada" onClick={() => setOpen(false)}>
              Lihat Armada <ArrowUpRight size={13} />
            </Link>
            <a href={waHref} target="_blank" rel="noreferrer">
              <MessageCircle size={13} /> Chat Admin WA
            </a>
          </div>
        </section>
      )}

      <button
        type="button"
        className="ai-fab-left"
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={20} /> : <Bot size={20} />}
        <span>{open ? "Tutup AI" : "Tanya AI"}</span>
      </button>
    </div>
  );
}