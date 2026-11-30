"use client";
import { useRef, useState } from "react";
import { Ikon3D, type NamaIkon3D } from "./ikon3d";

/** Perkecil foto di HP sebelum dikirim (sisi terpanjang 1600 px, JPEG 80%), agar unggahan cepat dan di bawah batas server. */
async function kecilkan(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 350 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const skala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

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
    let files = [...el.files];
    if (files.length > maks) { files = files.slice(0, maks); }
    setProses(true);
    const hasil = await Promise.all(files.map(kecilkan));
    try {
      const dt = new DataTransfer();
      hasil.forEach((f) => dt.items.add(f));
      el.files = dt.files;
    } catch { /* browser lama: kirim file asli */ }
    setProses(false);
    const kb = Math.round(hasil.reduce((x, f) => x + f.size, 0) / 1024);
    setInfo(hasil.length === 1 ? `${hasil[0].name} (${kb} KB)` : `${hasil.length} file dipilih (${kb} KB)${el.files.length < (ref.current?.files?.length ?? 0) ? "" : ""}`);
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
