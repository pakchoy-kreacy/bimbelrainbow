"use client";
import { useState } from "react";

/** Kolom PIN angka besar dengan tombol tampilkan/sembunyikan. */
export function PinInput({ id, name, pattern = "\\d{5,6}", autoComplete = "current-password", maks = 6 }: {
  id: string; name: string; pattern?: string; autoComplete?: string; maks?: number;
}) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={lihat ? "text" : "password"} inputMode="numeric" pattern={pattern} maxLength={maks}
        required autoComplete={autoComplete} className="input pin !pr-24" />
      <button type="button" onClick={() => setLihat((v) => !v)} aria-pressed={lihat} aria-controls={id}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-3 py-2 text-sm font-extrabold text-primary hover:bg-primary-soft">
        {lihat ? "Sembunyi" : "Lihat"}
      </button>
    </div>
  );
}
