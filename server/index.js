import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { pool } from "./db.js";
import { errorHandler } from "./middleware.js";
import { getSettings, wrap } from "./utils.js";
import authRoutes from "./routes/auth.js";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import ownerRoutes from "./routes/owner.js";
import chatRoutes from "./routes/chat.js";
import { ensureBucket } from "./storage.js";

const app = express();
if (config.trustProxy) app.set("trust proxy", 1);   // aktifkan bila di belakang nginx/Cloudflare
app.disable("x-powered-by");
// Foto mobil dimuat dari Supabase Storage, font dari Google Fonts. Chatbot lewat /api/chat (Gemini dipanggil server).
const supabaseOrigin = config.supabaseUrl ? [config.supabaseUrl] : [];
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", ...supabaseOrigin],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"]
    }
  }
}));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/health", wrap(async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok", service: "RTR API", ai: { enabled: !!config.geminiApiKey, model: config.geminiModel, key_from: config.geminiKeySource || null } });
}));
app.get("/api/config", wrap(async (_req, res) => {
  const s = await getSettings();
  res.json({ brand: s.brand, whatsappNumber: s.whatsapp_number, city: s.city });
}));

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);       // chatbot AI (Gemini dipanggil dari server)
app.use("/api", publicRoutes);          // katalog, kalender, kuotasi — tanpa login
app.use("/api/admin", adminRoutes);     // owner + admin
app.use("/api/owner", ownerRoutes);     // owner saja

app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan" }));

// Produksi: Express sekaligus menyajikan hasil `npm run build` (folder dist) -> satu domain, cookie login aman (SameSite=Strict).
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (fs.existsSync(path.join(dist, "index.html"))) {
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`RTR API berjalan di http://localhost:${config.port}`);
  console.log(config.geminiApiKey
    ? `Chatbot AI: AKTIF (model ${config.geminiModel}, kunci dari ${config.geminiKeySource})${config.geminiKeySource === "VITE_GEMINI_API_KEY" ? " — ganti nama variabel jadi GEMINI_API_KEY" : ""}`
    : "Chatbot AI: NONAKTIF — variabel GEMINI_API_KEY tidak ditemukan di environment server");
  ensureBucket().catch((e) => console.error("Supabase Storage:", e.message));
});
