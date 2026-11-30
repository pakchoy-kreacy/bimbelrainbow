import type { NamaIkon3D } from "./ikon3d";

/** Warna & ikon per mata pelajaran, dipakai konsisten di semua layar. */
export const GAYA_MAPEL: Record<string, { ikon: NamaIkon3D; tile: string; teks: string; bar: string }> = {
  Baca: { ikon: "buku", tile: "bg-primary-soft", teks: "text-primary", bar: "var(--primary)" },
  Tulis: { ikon: "pensil", tile: "bg-pink-soft", teks: "text-pink", bar: "var(--pink)" },
  Hitung: { ikon: "grafik", tile: "bg-mint-soft", teks: "text-mint", bar: "var(--mint)" },
};
export const gayaMapel = (m: string) => GAYA_MAPEL[m] ?? { ikon: "bintang" as NamaIkon3D, tile: "bg-sun-soft", teks: "text-[#8a5a00]", bar: "var(--sun-dark)" };
