import "server-only";
import { readSheet } from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";
import type { BarisImpor } from "./data";

export const KOLOM = ["Nama Anak", "Nama Orang Tua", "No HP Orang Tua", "Kelas", "Level", "Tutor", "Tanggal Lahir"] as const;

const kunci = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");
const PETA: Record<string, keyof BarisImpor> = {
  namaanak: "namaAnak", anak: "namaAnak", namamurid: "namaAnak", murid: "namaAnak",
  namaorangtua: "namaOrtu", namaortu: "namaOrtu", orangtua: "namaOrtu", ortu: "namaOrtu",
  nohporangtua: "hpOrtu", nohportu: "hpOrtu", hporangtua: "hpOrtu", nohp: "hpOrtu", hp: "hpOrtu", nowa: "hpOrtu",
  kelas: "kelas", level: "level", tutor: "tutor", guru: "tutor", tanggallahir: "tglLahir", tgllahir: "tglLahir",
};

function teks(v: unknown, kolom: keyof BarisImpor): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  let s = String(v).trim();
  // Excel sering menghapus angka 0 di depan nomor HP.
  if (kolom === "hpOrtu" && /^8\d{7,12}$/.test(s)) s = "0" + s;
  return s;
}

/** Baca file .xlsx: baris pertama = judul kolom (urutan bebas). */
export async function bacaExcel(buf: Buffer): Promise<{ rows: BarisImpor[]; kolomHilang: string[] }> {
  const data = await readSheet(buf);
  if (!data.length) return { rows: [], kolomHilang: ["Nama Anak", "Nama Orang Tua"] };
  const header = data[0].map((h) => PETA[kunci(h)]);
  const kolomHilang = [
    !header.includes("namaAnak") && "Nama Anak",
    !header.includes("namaOrtu") && "Nama Orang Tua",
  ].filter(Boolean) as string[];
  const rows = data.slice(1)
    .filter((r) => r.some((c) => c !== null && String(c).trim() !== ""))
    .map((r) => {
      const o: Partial<Record<keyof BarisImpor, string | null>> = {};
      header.forEach((k, i) => { if (k) o[k] = teks(r[i], k); });
      return o as BarisImpor;
    });
  return { rows, kolomHilang };
}

export async function templateExcel(): Promise<Buffer> {
  return writeXlsxFile([KOLOM.map((k) => ({ value: k, fontWeight: "bold" as const }))], {
    columns: KOLOM.map(() => ({ width: 22 })),
    sheet: "Murid",
  }).toBuffer();
}
