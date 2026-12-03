import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// API sederhana sebagai fondasi backend.
// Nomor WhatsApp dapat diubah melalui environment variable.
app.get("/api/config", (_req, res) => {
  res.json({
    brand: "RTR — Ramz Tour Rentcar",
    whatsappNumber: process.env.WHATSAPP_NUMBER || "6282162503778",
    city: "Medan, Sumatera Utara"
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "RTR API" });
});

app.listen(PORT, () => {
  console.log(`RTR API berjalan di http://localhost:${PORT}`);
});
