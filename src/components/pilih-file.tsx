"use client";
import { useState } from "react";
import { Ikon3D, type NamaIkon3D } from "./ikon3d";

/** Pengganti input file bawaan browser: tombol besar berbahasa Indonesia + nama file terpilih. */
export function PilihFile({ name, accept, label, ikon = "kamera", required = true }: {
  name: string; accept: string; label: string; ikon?: NamaIkon3D; required?: boolean;
}) {
  const [nama, setNama] = useState("");
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-[1.1rem] border-2 border-dashed border-primary/40 bg-primary-soft/50 p-3 transition-colors hover:bg-primary-soft focus-within:outline focus-within:outline-3 focus-within:outline-sun">
      <Ikon3D n={ikon} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block font-black text-primary">{nama ? "Ganti file" : label}</span>
        <span className="block truncate text-sm font-semibold text-muted">{nama || "Belum ada file dipilih"}</span>
      </span>
      <input type="file" name={name} accept={accept} required={required} className="sr-only"
        onChange={(e) => setNama(e.target.files?.[0]?.name ?? "")} />
    </label>
  );
}
