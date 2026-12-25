"use client";
import { Ikon } from "./icons";

/** Ikon pensil (atau tempat sampah bila `hapus`): membuka lipatan `#target` (beserta lipatan luarnya) lalu menggulir ke formulirnya. */
export function TombolUbah({ target, label, hapus = false }: { target: string; label: string; hapus?: boolean }) {
  return (
    <button type="button" aria-label={label} title={hapus ? "Hapus" : "Ubah"} className={`grid h-11 w-11 place-items-center rounded-2xl active:scale-90 ${hapus ? "bg-[#ffe1e1] text-[#b42318]" : "bg-primary-soft text-primary"}`}
      onClick={() => {
        const el = document.getElementById(target);
        for (let d = el?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
        el?.scrollIntoView({ block: "center" });
      }}><Ikon n={hapus ? "sampah" : "pensil"} className="h-5 w-5" /></button>
  );
}
