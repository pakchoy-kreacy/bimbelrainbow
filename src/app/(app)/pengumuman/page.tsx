import { bacaAction, koreksiPengumumanAction, pengumumanAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { listKelas, listPengumuman } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Kosong, Flash, Title, tglIndo, type SP } from "@/components/ui";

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
      {u.role === "tutor" && kelas.length === 0 && <p className="card p-4 font-semibold text-muted">Anda belum punya sesi. Minta admin memasangkan sesi dulu untuk mengirim pengumuman.</p>}
      {(u.role === "admin" || kelas.length > 0) && (
        <details className="card p-5" open={daftar.length === 0}>
          <summary className="cursor-pointer text-lg font-black">Buat pengumuman</summary>
        <form action={pengumumanAction} className="mt-4 space-y-3">
          <div><label className="label" htmlFor="judul">Judul</label><input id="judul" name="judul" required className="input" /></div>
          <div><label className="label" htmlFor="isi">Isi</label><textarea id="isi" name="isi" required rows={3} className="input" /></div>
          <div><label className="label" htmlFor="kelasId">Untuk</label>
            <select id="kelasId" name="kelasId" className="input">
              {u.role === "admin" && <option value="0">Semua orang tua</option>}
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select></div>
          <Kirim className="btn w-full">Kirim</Kirim>
        </form>
        </details>
      )}
      {daftar.length === 0 && <Kosong ikon="toa" judul="Belum ada pengumuman">{u.role === "ortu" ? "Info dari bimbel akan muncul di sini." : "Pengumuman yang dikirim akan tampil di sini."}</Kosong>}
      <ul className="space-y-3">
        {daftar.map((p) => (
          <li key={p.id} className="card space-y-1 p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-extrabold">{p.judul}</h2>
              {!p.dibaca && <span className="rounded-full bg-pink px-2 py-0.5 text-xs font-bold text-white">Baru</span>}
            </div>
            <p className="whitespace-pre-line">{p.isi}</p>
            <p className="text-sm text-muted">{p.pembuat} · {tglIndo(p.createdAt)}{p.kelasId ? " · khusus sesi" : ""}</p>
            {!p.dibaca && <form action={bacaAction}><input type="hidden" name="id" value={p.id} /><Kirim className="btn btn-soft !min-h-10">Tandai sudah dibaca</Kirim></form>}
            {(u.role === "admin" || (u.role === "tutor" && p.pembuatId === u.id)) && (
              <details className="pt-1">
                <summary className="cursor-pointer text-sm font-black text-primary after:hidden">Ubah / hapus</summary>
                <form action={koreksiPengumumanAction} className="mt-2 space-y-2 rounded-2xl bg-bg p-3">
                  <input type="hidden" name="id" value={p.id} />
                  <input name="judul" defaultValue={p.judul} required aria-label="Judul" className="input" />
                  <textarea name="isi" defaultValue={p.isi} required rows={3} aria-label="Isi" className="input" />
                  <div className="flex gap-2">
                    <Kirim name="aksi" value="simpan" className="btn btn-sm flex-1">Simpan</Kirim>
                    <Kirim name="aksi" value="hapus" formNoValidate konfirmasi={`Hapus pengumuman "${p.judul}"?`} className="btn btn-sm btn-warn">Hapus</Kirim>
                  </div>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
