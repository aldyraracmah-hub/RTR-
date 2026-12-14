import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, MessageCircle, Send, Sparkles, X, ArrowUpRight } from "lucide-react";
import { api } from "../admin/api";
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

export default function ChatAssistant() {
  const { contact } = useSite();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Halo! Saya Asisten AI RTR. Tanya apa saja soal pilihan mobil, harga, atau syarat sewa—saya bantu jawab sesuai kebutuhanmu."
    }
  ]);

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendMessage = async (customText) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    // Riwayat dikirim ke server (tanpa sapaan awal) supaya jawaban nyambung dengan obrolan sebelumnya.
    const history = [...messages.slice(1), { role: "user", text: text.slice(0, 1000) }]
      .map((m) => (m.role === "assistant" ? { ...m, text: m.text.slice(0, 3000) } : m))
      .slice(-20);
    setMessages((prev) => [...prev, { role: "user", text }]);
    if (!customText) setInput("");
    setLoading(true);

    try {
      const r = await api("/chat", { method: "POST", body: { messages: history } });
      setMessages((prev) => [...prev, { role: "assistant", text: r.data.reply }]);
    } catch (err) {
      console.error("Detail error AI:", err);
      const MSG = {
        AI_DISABLED: "Chatbot AI belum diaktifkan. Silakan chat langsung ke admin lewat WhatsApp.",
        AI_QUOTA: "Chatbot sedang ramai. Coba lagi beberapa saat lagi atau chat langsung ke admin WhatsApp.",
        // Pesan teknis ini hanya tampil saat pengembangan (npm run dev), tidak untuk pelanggan.
        AI_KEY_INVALID: import.meta.env.DEV ? "[DEV] Kunci GEMINI_API_KEY ditolak Google. Cek lagi kuncinya di .env." : null,
        AI_MODEL: import.meta.env.DEV ? "[DEV] Nama model Gemini tidak ditemukan. Cek GEMINI_MODEL di .env." : null
      };
      const devHint = import.meta.env.DEV && !err.code
        ? `[DEV] Server API tidak menjawab (${err.status || "tanpa respons"}: ${err.message}). Pastikan "npm run server" sedang berjalan dan sudah di-restart setelah update.`
        : null;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: MSG[err.code] || devHint || "Maaf, terjadi kendala saat menghubungi AI. Coba kirim ulang pertanyaanmu atau chat langsung ke admin WhatsApp."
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
              maxLength={1000}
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