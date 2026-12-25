"use client";
import { useState } from "react";

const fmt = (v: string) => v
  ? new Date(v + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
  : "Belum dipilih";

/** `otomatis`: formulirnya langsung terkirim saat tanggal diganti. */
/** Kolom tanggal dengan keterangan berbahasa Indonesia, karena format bawaan mengikuti bahasa HP. */
export function InputTanggal({ id, name, defaultValue = "", required = false, otomatis = false }: { id: string; name: string; defaultValue?: string; required?: boolean; otomatis?: boolean }) {
  const [v, setV] = useState(defaultValue);
  return (
    <div>
      <input id={id} name={name} type="date" value={v} onChange={(e) => { setV(e.target.value); if (otomatis && e.target.value >= "2000") e.currentTarget.form?.requestSubmit(); }} required={required} className="input" />
      <p className="mt-1 text-sm font-bold text-primary" aria-live="polite">{fmt(v)}</p>
    </div>
  );
}
