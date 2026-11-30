"use client";
import { useEffect, useState } from "react";
import { Ikon3D } from "./ikon3d";

const keBytes = (b64: string) => {
  const p = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

type Status = "memuat" | "tidak-didukung" | "perlu-pasang" | "ditolak" | "mati" | "nyala";

/** Tombol menyalakan notifikasi HP. Di iPhone hanya bisa setelah aplikasi dipasang ke layar utama. */
export function AktifkanNotif({ kunciPublik }: { kunciPublik: string | null }) {
  const [st, setSt] = useState<Status>("memuat");
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !kunciPublik) return setSt(ios && !standalone ? "perlu-pasang" : "tidak-didukung");
      if (Notification.permission === "denied") return setSt("ditolak");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setSt(sub ? "nyala" : "mati");
    })().catch(() => setSt("tidak-didukung"));
  }, [kunciPublik]);

  const nyalakan = async () => {
    setSibuk(true);
    try {
      const izin = await Notification.requestPermission();
      if (izin !== "granted") return setSt("ditolak");
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keBytes(kunciPublik!) });
      const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
      setSt(r.ok ? "nyala" : "mati");
    } catch {
      setSt("mati");
    } finally {
      setSibuk(false);
    }
  };

  const matikan = async () => {
    setSibuk(true);
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setSt("mati"); setSibuk(false);
  };

  if (st === "memuat" || st === "tidak-didukung") return null;
  const teks: Record<Exclude<Status, "memuat" | "tidak-didukung">, string> = {
    "perlu-pasang": "Di iPhone, pasang aplikasi ke layar utama dulu, lalu buka dari ikon Rainbow Kids untuk menyalakan notifikasi.",
    ditolak: "Notifikasi diblokir di HP ini. Buka pengaturan browser, izinkan notifikasi untuk Rainbow Kids, lalu coba lagi.",
    mati: "Dapatkan pemberitahuan di HP walau aplikasi tertutup: izin, SPP, pengumuman, dan kegiatan.",
    nyala: "Notifikasi HP menyala di perangkat ini.",
  };
  return (
    <div className={`card flex items-center gap-3 p-4 ${st === "nyala" ? "" : "ring-2 ring-sun"}`}>
      <Ikon3D n="bel" size={40} />
      <div className="min-w-0 flex-1">
        <p className="font-black">{st === "nyala" ? "Notifikasi HP aktif" : "Nyalakan notifikasi HP"}</p>
        <p className="text-sm font-semibold text-muted">{teks[st]}</p>
      </div>
      {st === "mati" && <button type="button" disabled={sibuk} onClick={nyalakan} className="btn btn-sun btn-sm shrink-0">{sibuk ? "..." : "Nyalakan"}</button>}
      {st === "nyala" && <button type="button" disabled={sibuk} onClick={matikan} className="btn btn-soft btn-sm shrink-0">Matikan</button>}
    </div>
  );
}
