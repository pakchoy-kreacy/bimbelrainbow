import { arsipMuridAction, buatMuridAction, imporAction } from "@/app/actions";
import { getDb } from "@/db";
import { daftarOrtu, listKelas, listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

export default async function MuridPage({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [murid, ortu, kelas] = await Promise.all([listMurid(db, u), daftarOrtu(db, u), listKelas(db, u)]);
  return (
    <>
      <Title back="/admin">Data murid</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <form action={buatMuridAction} className="card space-y-3 p-5">
        <h2 className="font-extrabold">Tambah murid</h2>
        <div><label className="label" htmlFor="nama">Nama murid</label><input id="nama" name="nama" required className="input" /></div>
        <div><label className="label" htmlFor="tglLahir">Tanggal lahir</label><input id="tglLahir" name="tglLahir" type="date" className="input" /></div>
        <div><label className="label" htmlFor="ortuId">Orang tua</label><select id="ortuId" name="ortuId" required className="input">{ortu.map((o) => <option key={o.id} value={o.id}>{o.nama} ({o.hp})</option>)}</select></div>
        <div><label className="label" htmlFor="kelasId">Kelas</label><select id="kelasId" name="kelasId" className="input"><option value="0">- belum ada -</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
        <button className="btn w-full">Tambah</button>
      </form>
      <form action={imporAction} className="card space-y-3 p-5">
        <h2 className="font-extrabold">Impor CSV</h2>
        <p className="text-sm text-muted">Kolom: <code>nama,ortu_nama,ortu_hp,kelas</code> (baris pertama = judul). Akun orang tua dibuat otomatis.</p>
        <input name="csv" type="file" accept=".csv,text/csv" className="input !pt-2.5" aria-label="File CSV" />
        <textarea name="teks" rows={3} placeholder="atau tempel isi CSV di sini" className="input" />
        <button className="btn btn-soft w-full">Impor</button>
      </form>
      <ul className="space-y-2">
        {murid.map((m) => (
          <li key={m.id} className="card flex items-center justify-between p-4">
            <span className="font-bold">{m.nama}</span>
            <form action={arsipMuridAction}><input type="hidden" name="id" value={m.id} /><button className="btn btn-warn !min-h-10 !px-3 text-sm">Arsipkan</button></form>
          </li>
        ))}
      </ul>
    </>
  );
}
