import { bacaAction, pengumumanAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { listKelas, listPengumuman } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, tglIndo, type SP } from "@/components/ui";

export default async function Pengumuman({ searchParams }: { searchParams: SP }) {
  const u = await requireUser();
  const sp = await searchParams;
  const db = getDb();
  const daftar = await listPengumuman(db, u);
  const kelas = u.role === "ortu" ? [] : await listKelas(db, u);
  return (
    <>
      <Title back={u.role === "ortu" ? "/beranda" : undefined} ikon="toa">Pengumuman</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {u.role !== "ortu" && (
        <form action={pengumumanAction} className="card space-y-3 p-5">
          <h2 className="font-extrabold">Buat pengumuman</h2>
          <div><label className="label" htmlFor="judul">Judul</label><input id="judul" name="judul" required className="input" /></div>
          <div><label className="label" htmlFor="isi">Isi</label><textarea id="isi" name="isi" required rows={3} className="input" /></div>
          <div><label className="label" htmlFor="kelasId">Untuk</label>
            <select id="kelasId" name="kelasId" className="input">
              {u.role === "admin" && <option value="0">Semua orang tua</option>}
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select></div>
          <Kirim className="btn w-full">Kirim</Kirim>
        </form>
      )}
      {daftar.length === 0 && <p className="card p-4 text-muted">Belum ada pengumuman.</p>}
      <ul className="space-y-3">
        {daftar.map((p) => (
          <li key={p.id} className="card space-y-1 p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-extrabold">{p.judul}</h2>
              {!p.dibaca && <span className="rounded-full bg-pink px-2 py-0.5 text-xs font-bold text-white">Baru</span>}
            </div>
            <p className="whitespace-pre-line">{p.isi}</p>
            <p className="text-sm text-muted">{p.pembuat} · {tglIndo(p.createdAt)}{p.kelasId ? " · khusus kelas" : ""}</p>
            {!p.dibaca && <form action={bacaAction}><input type="hidden" name="id" value={p.id} /><Kirim className="btn btn-soft !min-h-10">Tandai sudah dibaca</Kirim></form>}
          </li>
        ))}
      </ul>
    </>
  );
}
