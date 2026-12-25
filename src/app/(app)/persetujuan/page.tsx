import { putuskanIzinAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { listIzin } from "@/lib/data";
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
      {u.role === "admin" && <p className="text-sm text-muted">Admin dapat memutuskan setelah 24 jam tanpa respons tutor.</p>}
      {menunggu.length === 0 && <Kosong ikon="centang" judul="Tidak ada pengajuan">Izin atau sakit dari orang tua akan muncul di sini.</Kosong>}
      <ul className="space-y-3">
        {menunggu.map((r) => (
          <li key={r.id} className="card space-y-2 p-4">
            <div className="font-extrabold">{r.murid} · {r.jenis}</div>
            <div className="text-sm text-muted">{r.kelas} · {tglIndo(r.tanggal)}</div>
            <p>{r.alasan}</p>
            <form action={putuskanIzinAction} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              <Kirim name="keputusan" value="setuju" className="btn flex-1">Setujui</Kirim>
              <Kirim name="keputusan" value="tolak" className="btn btn-warn flex-1">Tolak</Kirim>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
