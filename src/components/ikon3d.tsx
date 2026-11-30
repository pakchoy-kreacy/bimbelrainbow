import Image from "next/image";

// Ilustrasi 3D dari Microsoft Fluent Emoji (lisensi MIT), disimpan lokal di /public/ikon.
export type NamaIkon3D =
  | "tunas" | "kalender" | "catatan" | "uang" | "toa" | "chat" | "kamera" | "palet" | "sekolah" | "centang"
  | "bintang" | "kunci" | "anak" | "grafik" | "bel" | "rumah" | "orang" | "sakit" | "buku" | "piala" | "pasang"
  | "lainnya" | "kartu" | "kelas" | "unduh" | "matahari" | "jadwal" | "pesta" | "modul" | "pensil" | "tunggu";

export function Ikon3D({ n, size = 40, className = "" }: { n: NamaIkon3D; size?: number; className?: string }) {
  return <Image src={`/ikon/${n}.png`} alt="" width={size} height={size} className={`select-none ${className}`} draggable={false} />;
}
