"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Pesan hasil aksi: melayang di atas menu bawah agar selalu terlihat walau halaman sudah digulir. */
export function Toast({ err, msg }: { err?: string; msg?: string }) {
  const teks = err ?? msg;
  const kunci = useSearchParams(); // berubah setiap aksi, jadi pesan yang sama pun muncul lagi
  const [buka, setBuka] = useState(true);
  useEffect(() => {
    setBuka(true);
    if (err) return;
    const t = setTimeout(() => setBuka(false), 5000);
    return () => clearTimeout(t);
  }, [teks, err, kunci]);
  if (!teks || !buka) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
      <button type="button" role="status" onClick={() => setBuka(false)}
        className={`pointer-events-auto w-full max-w-md animate-[naik_.25s_ease-out] rounded-2xl px-4 py-3 text-left font-bold shadow-lg ${err ? "bg-[#ffe4e4] text-[#b42318] ring-2 ring-[#f6b4b4]" : "bg-mint-soft text-[#146c43] ring-2 ring-[#a7e3c4]"}`}>
        {teks}
        <span className="mt-0.5 block text-xs font-semibold opacity-70">Ketuk untuk menutup</span>
      </button>
    </div>
  );
}
