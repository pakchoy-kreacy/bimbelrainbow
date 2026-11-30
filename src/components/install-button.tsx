"use client";
import { useEffect, useState } from "react";
import { Ikon } from "./icons";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * Tombol pasang PWA. Selalu tampil selama aplikasi belum terpasang.
 * Bila browser sudah memberi prompt (Chrome Android), tombol membuka prompt install;
 * bila belum (Chrome menunda prompt sampai halaman dipakai beberapa saat, atau iPhone), tombol menampilkan langkah manual.
 */
export function InstallButton({ className = "" }: { className?: string }) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [terpasang, setTerpasang] = useState(true);
  const [petunjuk, setPetunjuk] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setTerpasang(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const onInstalled = () => { setTerpasang(true); setEvt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (terpasang) return null;

  const pasang = async () => {
    if (!evt) return setPetunjuk((v) => !v);
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === "accepted") setTerpasang(true);
    setEvt(null);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <button type="button" onClick={pasang} className="btn btn-sun w-full">
        <Ikon n="pasang" /> Pasang aplikasi di HP
      </button>
      {petunjuk && (
        <div className="rounded-2xl bg-white p-4 text-sm font-semibold leading-relaxed shadow-sm">
          {ios ? (
            <ol className="list-decimal space-y-1 pl-5">
              <li>Buka halaman ini di <b>Safari</b>.</li>
              <li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li>
              <li>Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-1 pl-5">
              <li>Buka halaman ini di <b>Chrome</b>.</li>
              <li>Ketuk menu <b>titik tiga</b> di kanan atas.</li>
              <li>Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
