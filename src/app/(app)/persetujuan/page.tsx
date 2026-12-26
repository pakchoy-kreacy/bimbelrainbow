import { putuskanIzinAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { adminBolehPutuskan, listIzin } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Kosong, Flash, Title, tglIndo, type SP } from "@/components/ui";

export default async function Persetujuan({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("tutor", "admin");
  const sp = await searchParams;
  const menunggu = await listIzin(getDb(), u, "menunggu");
  return (
    <>
      <Title ikon="sakit">Pengajuan izin / sakit</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {u.role === "admin" && <p className="text-sm text-muted">Izin diputuskan guru sesinya. Kalau guru belum merespons 24 jam, admin bisa memutuskan.</p>}
      {menunggu.length === 0 && <Kosong ikon="centang" judul="Tidak ada pengajuan">Izin atau sakit dari orang tua akan muncul di sini.</Kosong>}
      <ul className="space-y-3">
        {menunggu.map((r) => (
          <li key={r.id} className="card space-y-2 p-4">
            <div className="font-extrabold">{r.murid} · {r.jenis}</div>
            <div className="text-sm text-muted">{r.kelas} · {tglIndo(r.tanggal)}</div>
            <p>{r.alasan}</p>
            {u.role === "tutor" || adminBolehPutuskan(u, r.tutorId, r.createdAt) ? <form action={putuskanIzinAction} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <Kirim name="keputusan" value="setuju" className="btn flex-1">Setujui</Kirim>
              <Kirim name="keputusan" value="tolak" className="btn btn-warn flex-1">Tolak</Kirim>
            </form> : <p className="rounded-2xl bg-sun-soft p-3 text-sm font-bold">Menunggu guru. Bisa Anda putuskan mulai {new Date(r.createdAt.getTime() + 24 * 3600_000).toLocaleString("id-ID", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })}.</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
