"use client";
import { useState } from "react";
import { Ikon } from "./icons";
import { LangkahPasang, usePasang } from "./pasang";

/** Tombol pasang PWA, tampil selama aplikasi belum terpasang. Tanpa prompt browser (mis. iPhone), tombol menampilkan langkah manual. */
export function InstallButton({ className = "" }: { className?: string }) {
  const { bisaPrompt, ios, terpasang, pasang } = usePasang();
  const [petunjuk, setPetunjuk] = useState(false);
  if (terpasang) return null;
  return (
    <div className={`space-y-2 ${className}`}>
      <button type="button" onClick={() => (bisaPrompt ? pasang() : setPetunjuk((v) => !v))} className="btn btn-sun w-full">
        <Ikon n="pasang" /> Pasang aplikasi di HP
      </button>
      {petunjuk && <LangkahPasang ios={ios} className="bg-white shadow-sm" />}
    </div>
  );
}
