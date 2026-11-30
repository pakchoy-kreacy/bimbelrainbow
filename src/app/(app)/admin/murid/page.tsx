import Link from "next/link";
import { PilihFile } from "@/components/pilih-file";
import { Kirim } from "@/components/kirim";
import { arsipMuridAction, buatMuridAction, imporAction } from "@/app/actions";
import { getDb } from "@/db";
import { daftarOrtu, listKelas, listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { PANDUAN_KOLOM } from "@/lib/excel";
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
        <ol className="space-y-1 text-sm font-semibold">
          <li><b>1.</b> Unduh template, isi lembar <b>Murid</b> (satu baris satu anak).</li>
          <li><b>2.</b> Simpan sebagai .xlsx, lalu pilih file di bawah dan ketuk Impor.</li>
          <li><b>3.</b> Kelas, level, guru, dan akun orang tua yang belum ada dibuat otomatis dengan PIN awal 123456.</li>
        </ol>
        <details className="rounded-2xl bg-bg p-3">
          <summary className="cursor-pointer text-sm font-black text-primary">Penjelasan tiap kolom</summary>
          <dl className="mt-2 space-y-2 text-sm">
            {PANDUAN_KOLOM.map(([k, w, d]) => (
              <div key={k}><dt className="font-black">{k} <span className="font-bold text-muted">({w})</span></dt><dd className="font-semibold text-muted">{d}</dd></div>
            ))}
          </dl>
        </details>
        <Link href="/api/template-impor" className="btn btn-soft w-full" prefetch={false}><Ikon n="unduh" /> Unduh template Excel</Link>
        <PilihFile name="excel" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" label="Pilih file Excel (.xlsx)" ikon="catatan" />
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
