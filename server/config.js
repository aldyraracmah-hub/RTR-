import "dotenv/config";

const need = (k) => {
  if (!process.env[k]) throw new Error(`Environment variable ${k} wajib diisi (lihat .env.example)`);
  return process.env[k];
};

// Kunci Gemini: dibersihkan dari spasi / tanda kutip yang sering ikut tertempel di dashboard hosting.
// Nama lain ikut diterima supaya salah nama variabel di Railway tidak membuat chatbot mati.
const geminiKey = (() => {
  for (const name of ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI_KEY", "VITE_GEMINI_API_KEY"]) {
    const v = (process.env[name] || "").trim().replace(/^["']+|["']+$/g, "").trim();
    if (v) return { name, value: v };
  }
  return { name: "", value: "" };
})();

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: need("DATABASE_URL"),
  jwtSecret: need("JWT_SECRET"),
  corsOrigin: (process.env.CORS_ORIGIN || "http://localhost:5173").split(","),
  isProd: process.env.NODE_ENV === "production",
  trustProxy: process.env.TRUST_PROXY === "true",
  maxAdmins: Number(process.env.MAX_ADMINS || 2),
  sessionHours: 8,
  // Supabase Postgres wajib SSL. Otomatis aktif bila DATABASE_URL mengandung "supabase", atau set DATABASE_SSL=true.
  databaseSsl: process.env.DATABASE_SSL
    ? process.env.DATABASE_SSL === "true"
    : /supabase\.(co|com)/.test(process.env.DATABASE_URL || ""),
  // Supabase Storage (foto mobil / sopir). Opsional: tanpa ini fitur upload dinonaktifkan.
  supabaseUrl: (process.env.SUPABASE_URL || "").replace(/\/+$/, ""),
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  supabaseBucket: process.env.SUPABASE_BUCKET || "rtr-media",
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB || 5),
  // Chatbot AI (Gemini). Key hanya ada di server, tidak pernah dikirim ke browser. Opsional: tanpa key chatbot menjawab "belum aktif".
  geminiApiKey: geminiKey.value,
  geminiKeySource: geminiKey.name,
  geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim()
};
if (config.jwtSecret.length < 32) throw new Error("JWT_SECRET minimal 32 karakter");
