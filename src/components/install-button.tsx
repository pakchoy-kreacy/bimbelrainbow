"use client";
import { useEffect, useState } from "react";
import { Ikon } from "./icons";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Tombol pasang PWA. Tidak tampil bila aplikasi sudah terpasang / dibuka dari layar utama. */
export function InstallButton() {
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

  if (terpasang || (!evt && !ios)) return null;

  const pasang = async () => {
    if (evt) {
      await evt.prompt();
      const { outcome } = await evt.userChoice;
      if (outcome === "accepted") setTerpasang(true);
      setEvt(null);
    } else setPetunjuk((v) => !v);
  };

  return (
    <div className="space-y-2">
      <button type="button" onClick={pasang} className="btn w-full !bg-sun !text-ink hover:!bg-[#ffbb14]">
        <Ikon n="pasang" /> Pasang aplikasi di HP
      </button>
      {petunjuk && (
        <p className="rounded-2xl bg-sun-soft p-3 text-sm font-semibold">
          Di iPhone: ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di Safari, lalu pilih <b>Tambah ke Layar Utama</b>.
        </p>
      )}
    </div>
  );
}
