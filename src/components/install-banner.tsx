"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LangkahPasang, usePasang } from "./pasang";

const KUNCI = "rk-pasang-ditutup";
const JEDA_HARI = 3;

/**
 * Notifikasi "Pasang aplikasi" yang muncul sendiri dari bawah layar
 * bila aplikasi dibuka di browser (belum terpasang). Ditutup -> muncul lagi 3 hari kemudian.
 */
export function InstallBanner() {
  const { bisaPrompt, ios, terpasang, pasang } = usePasang();
  const [buka, setBuka] = useState(false);
  const [langkah, setLangkah] = useState(false);
  const path = usePathname();

  useEffect(() => {
    let ditutup = 0;
    try { ditutup = Number(localStorage.getItem(KUNCI) ?? 0); } catch {}
    if (Date.now() - ditutup <= JEDA_HARI * 864e5) return;
    const t = setTimeout(() => setBuka(true), 1200);
    return () => clearTimeout(t);
  }, []);

  const tutup = () => {
    setBuka(false);
    try { localStorage.setItem(KUNCI, String(Date.now())); } catch {}
  };

  // Halaman masuk sudah punya tombol pasang sendiri; jangan tutupi formulirnya.
  if (terpasang || !buka || path === "/login" || path === "/ganti-pin") return null;
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="pasang-judul"
      className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.75rem)] z-30 mx-auto max-w-[34rem] animate-[naik_.35s_cubic-bezier(.2,.9,.25,1.2)_both] rounded-[1.75rem] bg-white p-4 text-ink shadow-[0_18px_40px_-12px_rgb(27_38_71/0.45)] ring-1 ring-black/5">
      <div className="flex items-center gap-3">
        <Image src="/icon-192.png" alt="" width={56} height={56} className="rounded-2xl" />
        <div className="flex-1">
          <p id="pasang-judul" className="font-black leading-tight">Pasang Rainbow Kids di HP</p>
          <p className="text-sm font-semibold text-muted">Buka langsung dari layar utama, tanpa ketik alamat.</p>
        </div>
      </div>
      {langkah && <LangkahPasang ios={ios} className="mt-3 bg-sun-soft" />}
      <div className="mt-3 grid grid-cols-[1fr_2fr] gap-2">
        <button type="button" onClick={tutup} className="btn btn-soft btn-sm !min-h-12">Nanti</button>
        <button type="button" onClick={() => (bisaPrompt ? pasang() : langkah ? tutup() : setLangkah(true))} className="btn btn-sun btn-sm !min-h-12">{langkah && !bisaPrompt ? "Oke, saya coba" : "Pasang sekarang"}</button>
      </div>
    </div>
  );
}
