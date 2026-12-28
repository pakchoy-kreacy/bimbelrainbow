"use client";
import { useRef, useState } from "react";
import { kecilkan } from "@/lib/kecilkan";
import { Ikon3D, type NamaIkon3D } from "./ikon3d";

/** Pengganti input file bawaan browser: tombol besar berbahasa Indonesia, nama file, dan foto otomatis diperkecil. */
export function PilihFile({ name, accept, label, ikon = "kamera", required = true, banyak = false, maks = 8 }: {
  name: string; accept: string; label: string; ikon?: NamaIkon3D; required?: boolean; banyak?: boolean; maks?: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [info, setInfo] = useState("");
  const [proses, setProses] = useState(false);

  const ubah = async () => {
    const el = ref.current;
    if (!el?.files?.length) return setInfo("");
    const files = [...el.files].slice(0, maks);
    setProses(true);
    // Formulir ditahan browser selama foto diperkecil, supaya foto asli yang besar tidak ikut terkirim.
    el.setCustomValidity("Tunggu sebentar, foto masih disiapkan.");
    const hasil = await Promise.all(files.map((f) => kecilkan(f)));
    try {
      const dt = new DataTransfer();
      hasil.forEach((f) => dt.items.add(f));
      el.files = dt.files;
    } catch { /* browser lama: kirim file asli */ }
    el.setCustomValidity("");
    setProses(false);
    const kb = Math.round(hasil.reduce((x, f) => x + f.size, 0) / 1024);
    setInfo(hasil.length === 1 ? `${hasil[0].name} (${kb} KB)` : `${hasil.length} file dipilih (${kb} KB)`);
  };

  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-[1.1rem] border-2 border-dashed border-primary/40 bg-primary-soft/50 p-3 transition-colors hover:bg-primary-soft focus-within:outline focus-within:outline-3 focus-within:outline-sun">
      <Ikon3D n={ikon} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block font-black text-primary">{proses ? "Menyiapkan foto..." : info ? "Ganti pilihan" : label}</span>
        <span className="block truncate text-sm font-semibold text-muted">{info || (banyak ? `Bisa pilih beberapa sekaligus (maks. ${maks})` : "Belum ada file dipilih")}</span>
      </span>
      <input ref={ref} type="file" name={name} accept={accept} required={required} multiple={banyak} className="sr-only" onChange={ubah} />
    </label>
  );
}
