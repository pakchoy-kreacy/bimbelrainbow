import "server-only";
import { readSheet } from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";
import type { BarisImpor } from "./data";

export const KOLOM = ["Nama Anak", "Sesi", "Level Baca", "Level Tulis", "Level Hitung", "Tutor", "No HP Orang Tua", "Tanggal Lahir"] as const;

const kunci = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");
const PETA: Record<string, keyof BarisImpor> = {
  namaanak: "namaAnak", anak: "namaAnak", namamurid: "namaAnak", murid: "namaAnak",
  namaorangtua: "namaOrtu", namaortu: "namaOrtu", orangtua: "namaOrtu", ortu: "namaOrtu",
  nohporangtua: "hpOrtu", nohportu: "hpOrtu", hporangtua: "hpOrtu", nohp: "hpOrtu", hp: "hpOrtu", nowa: "hpOrtu",
  kelas: "kelas", sesi: "kelas", level: "level", tutor: "tutor", levelbaca: "levelBaca", leveltulis: "levelTulis", levelhitung: "levelHitung",
  baca: "levelBaca", tulis: "levelTulis", hitung: "levelHitung", guru: "tutor", tanggallahir: "tglLahir", tgllahir: "tglLahir",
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
  if (!data.length) return { rows: [], kolomHilang: ["Nama Anak"] };
  const header = data[0].map((h) => PETA[kunci(h)]);
  const kolomHilang = [!header.includes("namaAnak") && "Nama Anak"].filter(Boolean) as string[];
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
  ["Nama Anak", "Wajib", "Nama panggilan di bimbel. Orang tua memilih nama ini saat masuk, jadi harus berbeda tiap anak (tambah inisial bila sama, mis. Aisyah R.)."],
  ["Sesi", "Disarankan", "Nama sesi, mis. Sesi 1 sampai Sesi 5. Bila belum ada, sesi dibuat otomatis (isi juga kolom Tutor). Guru yang mengimpor cukup mengisi sesinya sendiri."],
  ["Level Baca / Tulis / Hitung", "Opsional", "Level anak per mata pelajaran, mis. Lv 1, Lv 2, atau Pra tulis. Level harus sudah ada (tombol Pasang kurikulum Bimba di menu Sesi & level)."],
  ["Tutor", "Bila sesi baru", "Nama guru kelas. Bila belum ada, akun guru dibuat otomatis dengan PIN 123456."],
  ["No HP Orang Tua", "Opsional", "Untuk catatan admin. Boleh kosong."],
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

/** Unduhan rekap bulanan sebagai .xlsx. */
export async function rekapExcel(bulan: string, baris: import("./data").BarisRekap[], admin: boolean): Promise<Buffer> {
  const judul = ["Nama anak", "Sesi", "Baca", "Tulis", "Hitung", "Rata nilai", "Jumlah tes", "Hadir", "Izin", "Sakit", "Alfa", "% hadir", ...(admin ? ["SPP"] : [])];
  const sel = (r: import("./data").BarisRekap, mp: string) => { const x = r.mapel.find((m) => m.mapel === mp); return x ? `${x.level} (${x.selesai}/${x.total})` : ""; };
  const SPP = { belum: "Belum bayar", menunggu: "Menunggu cek", lunas: "Lunas" } as const;
  return writeXlsxFile([
    [{ value: `Rekap ${bulan}`, fontWeight: "bold" as const }],
    judul.map((j) => ({ value: j, fontWeight: "bold" as const, backgroundColor: "#FFF2C7" })),
    ...baris.map((r) => [
      { value: r.murid }, { value: r.kelas }, { value: sel(r, "Baca") }, { value: sel(r, "Tulis") }, { value: sel(r, "Hitung") },
      r.rataNilai === null ? { value: "" } : { value: r.rataNilai, type: Number },
      { value: r.jumlahTes, type: Number }, { value: r.hadir, type: Number }, { value: r.izin, type: Number },
      { value: r.sakit, type: Number }, { value: r.alfa, type: Number },
      r.persenHadir === null ? { value: "" } : { value: r.persenHadir, type: Number },
      ...(admin ? [{ value: r.spp ? SPP[r.spp] : "Tidak ada tagihan" }] : []),
    ]),
  ], { columns: judul.map((_, i) => ({ width: i < 5 ? 24 : 12 })), sheet: "Rekap" }).toBuffer();
}
