"use client";
import { Ikon } from "./icons";

/** Ikon pensil: membuka lipatan `#target` (beserta lipatan luarnya) lalu menggulir ke formulirnya. */
export function TombolUbah({ target, label }: { target: string; label: string }) {
  return (
    <button type="button" aria-label={label} title="Ubah" className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-soft text-primary active:scale-90"
      onClick={() => {
        const el = document.getElementById(target);
        for (let d = el?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
        el?.scrollIntoView({ block: "center" });
      }}><Ikon n="pensil" className="h-5 w-5" /></button>
  );
}
