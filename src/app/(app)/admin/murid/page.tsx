import Link from "next/link";
import { InputTanggal } from "@/components/input-tanggal";
import { PilihFile } from "@/components/pilih-file";
import { Kirim } from "@/components/kirim";
import { sppMuridAction, arsipMuridAction, buatMuridAction, imporAction } from "@/app/actions";
import { getDb } from "@/db";
import { listKelas, listMurid, rekapBiodata } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { PANDUAN_KOLOM } from "@/lib/excel";
import { Flash, Title, rupiah, type SP } from "@/components/ui";
import { Ikon } from "@/components/icons";

export default async function MuridPage({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [murid, kelas, bio] = await Promise.all([listMurid(db, u), listKelas(db, u), rekapBiodata(db, u)]);
  const lengkap = new Set(bio.filter((r) => r.b).map((r) => r.muridId));
  return (
    <>
      <Title back="/admin" ikon="anak">Data murid</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <form action={imporAction} className="card space-y-3 p-5">
        <h2 className="text-lg font-black">Impor dari Excel</h2>
        <ol className="space-y-1 text-sm font-semibold">
          <li><b>1.</b> Unduh template, isi lembar <b>Murid</b> (satu baris satu anak).</li>
          <li><b>2.</b> Simpan sebagai .xlsx, lalu pilih file di bawah dan ketuk Impor.</li>
          <li><b>3.</b> Setiap anak otomatis bisa dipakai masuk oleh orang tuanya (PIN awal 123456). Sesi, level, dan guru yang belum ada dibuat otomatis.</li>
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
          <div><label className="label" htmlFor="tglLahir">Tanggal lahir</label><InputTanggal id="tglLahir" name="tglLahir" /></div>
          <div><label className="label" htmlFor="hp">No HP orang tua (opsional)</label><input id="hp" name="hp" type="tel" inputMode="tel" className="input" placeholder="08xxxxxxxxxx" /></div>
          <div><label className="label" htmlFor="kelasId">Sesi</label>
            <select id="kelasId" name="kelasId" className="input"><option value="0">Belum ada sesi</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
          <Kirim className="btn w-full">Tambah murid</Kirim>
          <p className="text-sm font-semibold text-muted">Orang tua langsung bisa masuk: pilih sesi, pilih nama anak, PIN 123456.</p>
        </form>
      </details>

      <section className="card flex items-center gap-3 p-4">
        <div className="flex-1">
          <p className="font-black">Biodata (sesuai akta)</p>
          <p className="text-sm font-semibold text-muted">{lengkap.size} dari {murid.length} sudah diisi orang tua</p>
        </div>
        <a href="/api/biodata" className="btn btn-sm shrink-0"><Ikon n="unduh" /> Rekap Excel</a>
      </section>
      <h2 className="font-black">{murid.length} murid aktif</h2>
      {murid.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada murid. Mulai dengan impor Excel di atas.</p>}
      <ul className="space-y-2">
        {murid.map((m) => (
          <li key={m.id} className="card flex flex-wrap items-center justify-between gap-2 p-4">
            <span className="min-w-0 flex-1">
              <Link href={`/anak/${m.id}`} className="block font-extrabold text-primary">{m.nama}</Link>
              <Link href={`/biodata?anak=${m.id}`} className={`text-xs font-black ${lengkap.has(m.id) ? "text-mint" : "text-pink"}`}>{lengkap.has(m.id) ? "Biodata lengkap" : "Biodata belum diisi"}</Link>
            </span>
            <details className="shrink-0">
              <summary className="cursor-pointer text-xs font-black text-primary">{m.sppBulanan ? rupiah(m.sppBulanan) : "SPP umum"}</summary>
              <form action={sppMuridAction} className="mt-2 flex gap-1.5">
                <input type="hidden" name="id" value={m.id} />
                <input name="spp" inputMode="numeric" defaultValue={m.sppBulanan ?? ""} placeholder="Kosong = umum" aria-label={`SPP ${m.nama}`} className="input !min-h-10 !w-32 !px-2 text-sm" />
                <Kirim className="btn btn-sm !min-h-10 !px-3">Simpan</Kirim>
              </form>
            </details>
            <form action={arsipMuridAction}><input type="hidden" name="id" value={m.id} /><Kirim className="btn btn-sm btn-warn">Arsipkan</Kirim></form>
          </li>
        ))}
      </ul>
    </>
  );
}
