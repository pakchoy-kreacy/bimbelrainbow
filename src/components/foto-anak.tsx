"use client";

import { useRef, useState } from "react";
import { fotoAnakAction } from "@/app/actions";

/** Foto profil anak di beranda; ketuk untuk ganti. Foto diperkecil di HP sebelum dikirim. */
export function FotoAnak({ anakId, ada, versi, bisaUbah }: { anakId: number; ada: boolean; versi: string; bisaUbah: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [proses, setProses] = useState(false);

  async function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const asli = e.target.files?.[0];
    if (!asli) return;
    setProses(true);
    try {
      const bmp = await createImageBitmap(asli);
      const s = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
      if (blob) {
        const dt = new DataTransfer();
        dt.items.add(new File([blob], "foto.jpg", { type: "image/jpeg" }));
        input.current!.files = dt.files;
      }
    } catch { /* kirim file asli bila gagal diperkecil */ }
    form.current?.requestSubmit();
  }

  const gambar = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ada ? `/api/foto-anak/${anakId}?v=${versi}` : "/brand/bintang.png"} alt=""
      className="h-full w-full object-cover" />
  );
  const bingkai = "absolute -top-1 right-4 h-[5.5rem] w-[5.5rem] rotate-6 overflow-hidden rounded-[1.6rem] border-4 border-white bg-white shadow-md";

  if (!bisaUbah) return <div className={bingkai}>{gambar}</div>;
  return (
    <form ref={form} action={fotoAnakAction}>
      <input type="hidden" name="anak" value={anakId} />
      <label className={`${bingkai} cursor-pointer`} aria-label={ada ? "Ganti foto anak" : "Pasang foto anak"}>
        {gambar}
        <input ref={input} type="file" name="foto" accept="image/*" className="sr-only" onChange={pilih} />
        <span className="absolute inset-x-0 bottom-0 bg-black/45 py-0.5 text-center text-[10px] font-black text-white">
          {proses ? "Menyimpan…" : ada ? "Ganti foto" : "Pasang foto"}
        </span>
      </label>
    </form>
  );
}
