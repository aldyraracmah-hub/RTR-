import { z } from "zod";

export const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD")
  .refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal tidak valid");

export const phone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+?\d{8,15}$/, "Nomor telepon tidak valid"));

export const password = z
  .string()
  .min(10, "Password minimal 10 karakter")
  .max(100)
  .regex(/[A-Za-z]/, "Password harus mengandung huruf")
  .regex(/\d/, "Password harus mengandung angka");

export const service = z.enum(["self_drive", "with_driver"]);
export const area = z.enum(["in_city", "out_city"]);
export const transmission = z.enum(["manual", "automatic"]);
export const bookingStatus = z.enum(["pending", "confirmed", "ongoing", "completed", "cancelled"]);
export const id = z.number().int().positive();
export const nik = z.string().regex(/^\d{16}$/, "NIK harus 16 digit");
export const rupiahInt = z.number().int().min(0).max(1_000_000_000);

export const rangeOk = (v) => v.end_date >= v.start_date;
