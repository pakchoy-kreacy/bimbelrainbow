"use client";
import { useSyncExternalStore } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Keadaan = { evt: BIPEvent | null; ios: boolean; terpasang: boolean };

// Browser hanya mengirim beforeinstallprompt sekali di awal, jadi disimpan di sini agar tombol yang tampil belakangan tetap bisa memakainya.
const DI_SERVER: Keadaan = { evt: null, ios: false, terpasang: true };
let keadaan = DI_SERVER;
const pendengar = new Set<() => void>();
function ubah(baru: Partial<Keadaan>) {
  keadaan = { ...keadaan, ...baru };
  pendengar.forEach((f) => f());
}

if (typeof window !== "undefined") {
  keadaan = {
    evt: null,
    ios: /iphone|ipad|ipod/i.test(navigator.userAgent),
    terpasang: window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ubah({ evt: e as BIPEvent }); });
  window.addEventListener("appinstalled", () => ubah({ evt: null, terpasang: true }));
}

const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

/** Keadaan pemasangan aplikasi. `pasang` membuka prompt browser. */
export function usePasang() {
  const { evt, ios, terpasang } = useSyncExternalStore(langganan, () => keadaan, () => DI_SERVER);
  const pasang = async () => {
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    ubah({ evt: null, terpasang: outcome === "accepted" });
  };
  return { bisaPrompt: !!evt, ios, terpasang, pasang };
}

/** Langkah manual bila browser belum memberi prompt. */
export function LangkahPasang({ ios, className }: { ios: boolean; className: string }) {
  return (
    <ol className={`list-decimal space-y-1 rounded-2xl p-3 pl-8 text-sm font-bold ${className}`}>
      {ios ? (<>
        <li>Buka di <b>Safari</b>, ketuk <b>Bagikan</b> (kotak panah ke atas).</li>
        <li>Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.</li>
      </>) : (<>
        <li>Buka di <b>Chrome</b>, ketuk menu <b>titik tiga</b> di kanan atas.</li>
        <li>Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</li>
      </>)}
    </ol>
  );
}
