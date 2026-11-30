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

/** Penjelasan tiap kolom, dipakai di lembar Petunjuk dan di halaman Murid. */
export const PANDUAN_KOLOM: [string, string, string][] = [
  ["Nama Anak", "Wajib", "Nama panggilan di bimbel. Dipakai orang tua untuk masuk, jadi harus berbeda tiap anak (tambah inisial bila sama, mis. Aisyah R.)."],
  ["Nama Orang Tua", "Wajib", "Nama ayah/bunda. Kakak-adik cukup ditulis dengan nama orang tua dan No HP yang sama agar masuk satu akun."],
  ["No HP Orang Tua", "Disarankan", "Untuk menyatukan kakak-adik dalam satu akun. Boleh kosong."],
  ["Kelas", "Opsional", "Nama kelas. Bila belum ada, kelas dibuat otomatis (isi juga kolom Tutor)."],
  ["Level", "Opsional", "Nama level, mis. Level 1. Bila belum ada, dibuat otomatis."],
  ["Tutor", "Bila kelas baru", "Nama guru kelas. Bila belum ada, akun guru dibuat otomatis dengan PIN 123456."],
  ["Tanggal Lahir", "Opsional", "Format tanggal Excel biasa."],
];

export async function templateExcel(): Promise<Buffer> {
  return writeXlsxFile([
    {
      sheet: "Murid",
      data: [KOLOM.map((k) => ({ value: k, fontWeight: "bold" as const, backgroundColor: "#FFF2C7" }))],
      columns: KOLOM.map(() => ({ width: 24 })),
    },
    {
      sheet: "Petunjuk",
      data: [
        [{ value: "Cara mengisi: isi data di lembar Murid, satu baris satu anak. Jangan ubah judul kolom.", fontWeight: "bold" as const }],
        [],
        [{ value: "Kolom", fontWeight: "bold" as const }, { value: "Wajib?", fontWeight: "bold" as const }, { value: "Keterangan", fontWeight: "bold" as const }],
        ...PANDUAN_KOLOM.map(([k, w, d]) => [{ value: k }, { value: w }, { value: d, wrap: true }]),
      ],
      columns: [{ width: 20 }, { width: 16 }, { width: 80 }],
    },
  ]).toBuffer();
}
