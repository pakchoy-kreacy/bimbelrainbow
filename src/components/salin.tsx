"use client";
import { useState } from "react";

/** Tombol salin (mis. nomor rekening). */
export function Salin({ teks, label = "Salin" }: { teks: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn btn-sm btn-soft shrink-0"
      onClick={async () => { try { await navigator.clipboard.writeText(teks); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* abaikan */ } }}>
      {ok ? "Tersalin" : label}
    </button>
  );
}
