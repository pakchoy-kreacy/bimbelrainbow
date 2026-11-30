import Link from "next/link";
import { AktifkanNotif } from "@/components/aktifkan-notif";
import { vapidPublik } from "@/lib/push";
import { getDb } from "@/db";
import { notifikasi } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Title, tglIndo } from "@/components/ui";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

export default async function Notifikasi() {
  const u = await requireUser();
  const daftar = await notifikasi(getDb(), u);
  return (
    <>
      <Title ikon="bel">Notifikasi</Title>
      {!u.intip && <AktifkanNotif kunciPublik={vapidPublik()} />}
      {daftar.length === 0 && (
        <div className="card p-6 text-center">
          <Ikon3D n="pesta" size={64} className="mx-auto" />
          <p className="mt-2 font-black">Tidak ada yang perlu dicek</p>
          <p className="text-sm font-semibold text-muted">
            {u.role === "ortu" ? "Kabar izin, tagihan SPP, dan pengumuman baru akan muncul di sini." : "Pengajuan izin, bukti bayar, dan pengumuman baru akan muncul di sini."}
          </p>
        </div>
      )}
      <ul className="space-y-2">
        {daftar.map((n, i) => (
          <li key={i}>
            <Link href={n.href} className="card flex items-start gap-3 p-4 active:scale-[.98]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-pink-soft"><Ikon3D n={n.ikon as NamaIkon3D} size={32} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-black leading-tight">{n.judul}</span>
                <span className="line-clamp-2 block text-sm font-semibold text-muted">{n.isi}</span>
                {n.waktu && <span className="text-xs font-bold text-muted">{tglIndo(n.waktu)}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
