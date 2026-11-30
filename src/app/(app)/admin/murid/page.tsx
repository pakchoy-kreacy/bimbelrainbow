import Link from "next/link";
import { Kirim } from "@/components/kirim";
import { arsipMuridAction, buatMuridAction, imporAction } from "@/app/actions";
import { getDb } from "@/db";
import { daftarOrtu, listKelas, listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";
import { Ikon } from "@/components/icons";

export default async function MuridPage({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [murid, ortu, kelas] = await Promise.all([listMurid(db, u), daftarOrtu(db, u), listKelas(db, u)]);
  return (
    <>
      <Title back="/admin" ikon="anak">Data murid</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <form action={imporAction} className="card space-y-3 p-5">
        <h2 className="text-lg font-black">Impor dari Excel</h2>
        <p className="text-sm font-semibold text-muted">
          Kolom: Nama Anak, Nama Orang Tua, No HP Orang Tua, Kelas, Level, Tutor, Tanggal Lahir.
          Kelas, level, guru, dan akun orang tua yang belum ada dibuat otomatis (PIN awal 123456).
        </p>
        <Link href="/api/template-impor" className="btn btn-soft w-full" prefetch={false}><Ikon n="unduh" /> Unduh template Excel</Link>
        <input name="excel" type="file" required accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          aria-label="File Excel" className="input !pt-3" />
        <Kirim className="btn w-full">Impor</Kirim>
      </form>

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah satu murid</summary>
        <form action={buatMuridAction} className="mt-4 space-y-3">
          <div><label className="label" htmlFor="nama">Nama anak (dipakai orang tua untuk masuk)</label><input id="nama" name="nama" required className="input" /></div>
          <div><label className="label" htmlFor="tglLahir">Tanggal lahir</label><input id="tglLahir" name="tglLahir" type="date" className="input" /></div>
          <div><label className="label" htmlFor="ortuId">Orang tua</label>
            {ortu.length ? (
              <select id="ortuId" name="ortuId" required className="input">{ortu.map((o) => <option key={o.id} value={o.id}>{o.nama}{o.hp ? ` (${o.hp})` : ""}</option>)}</select>
            ) : <p className="text-sm font-semibold text-muted">Belum ada akun orang tua. Buat di menu Akun, atau pakai impor Excel.</p>}
          </div>
          <div><label className="label" htmlFor="kelasId">Kelas</label>
            <select id="kelasId" name="kelasId" className="input"><option value="0">Belum ada kelas</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
          <Kirim className="btn w-full" disabled={!ortu.length}>Tambah</Kirim>
        </form>
      </details>

      <h2 className="font-black">{murid.length} murid aktif</h2>
      {murid.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada murid. Mulai dengan impor Excel di atas.</p>}
      <ul className="space-y-2">
        {murid.map((m) => (
          <li key={m.id} className="card flex items-center justify-between gap-2 p-4">
            <Link href={`/anak/${m.id}`} className="font-extrabold text-primary">{m.nama}</Link>
            <form action={arsipMuridAction}><input type="hidden" name="id" value={m.id} /><Kirim className="btn btn-sm btn-warn">Arsipkan</Kirim></form>
          </li>
        ))}
      </ul>
    </>
  );
}
