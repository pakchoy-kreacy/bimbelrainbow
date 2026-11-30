import Link from "next/link";
import { Kirim } from "@/components/kirim";
import { notFound } from "next/navigation";
import { absensiAction, buatMuridAction, catatanAction, imporAction, modulAction, naikLevelAction, nilaiAction } from "@/app/actions";
import { PilihFile } from "@/components/pilih-file";
import { getDb } from "@/db";
import { AccessError, daftarLevel, hariIni, listKelas, muridDiKelas, perkembangan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

export default async function KelasPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requireUser("tutor", "admin");
  const { id } = await params;
  const sp = await searchParams;
  const db = getDb();
  const kelasId = Number(id);
  const kelas = (await listKelas(db, u)).find((k) => k.id === kelasId);
  const murid = kelas ? await muridDiKelas(db, u, kelasId).catch((e) => { if (e instanceof AccessError) return null; throw e; }) : null;
  if (!kelas || !murid) notFound();
  const [detail, semuaLevel] = await Promise.all([Promise.all(murid.map((m) => perkembangan(db, u, m.id))), daftarLevel(db, u)]);
  const levelBerikut = (id: number | null) => {
    const i = semuaLevel.findIndex((l) => l.id === id);
    return i >= 0 ? semuaLevel[i + 1] : undefined;
  };
  return (
    <>
      <Title back={u.role === "admin" ? "/admin" : "/tutor"} ikon="pensil">{kelas.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {murid.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada murid di kelas ini. Tambahkan lewat tombol di bawah.</p>}
      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah murid ke kelas ini</summary>
        <form action={buatMuridAction} className="mt-4 space-y-2">
          <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="kembali" value={`/tutor/kelas/${kelasId}`} />
          <label className="label" htmlFor="namaBaru">Nama anak</label>
          <div className="flex gap-2">
            <input id="namaBaru" name="nama" required className="input" placeholder="Nama panggilan" />
            <Kirim className="btn !px-5">Tambah</Kirim>
          </div>
        </form>
        <form action={imporAction} className="mt-4 space-y-2 border-t-2 border-dashed border-line pt-4">
          <input type="hidden" name="kembali" value={`/tutor/kelas/${kelasId}`} />
          <p className="text-sm font-semibold text-muted">Banyak murid sekaligus: isi kolom <b>Nama Anak</b> di template Excel (minta template ke admin, atau cukup satu kolom berjudul Nama Anak).</p>
          <PilihFile name="excel" accept=".xlsx" label="Pilih file Excel (.xlsx)" ikon="catatan" />
          <Kirim className="btn btn-soft w-full">Impor ke kelas ini</Kirim>
        </form>
      </details>
      <form action={absensiAction} className="card space-y-3 p-5">
        <input type="hidden" name="kelasId" value={kelasId} />
        <h2 className="font-extrabold">Absensi</h2>
        <div><label className="label" htmlFor="tanggal">Tanggal</label><input id="tanggal" name="tanggal" type="date" defaultValue={hariIni()} className="input" /></div>
        <ul className="divide-y divide-black/5">
          {murid.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 py-2">
              <span className="font-bold">{m.nama}</span>
              <select name={`status_${m.id}`} defaultValue="hadir" className="input !w-32" aria-label={`Status ${m.nama}`}>
                <option value="hadir">Hadir</option><option value="izin">Izin</option><option value="sakit">Sakit</option><option value="alfa">Alfa</option>
              </select>
            </li>
          ))}
        </ul>
        <Kirim className="btn w-full">Simpan absensi</Kirim>
      </form>
      {detail.map((p) => (
        <section key={p.murid.id} className="card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">{p.murid.nama}</h2>
            <Link href={`/anak/${p.murid.id}`} className="text-sm font-bold text-primary underline">Lihat perkembangan</Link>
          </div>
          <p className="text-sm text-muted">{p.level?.nama} · modul {p.modulSelesai}/{p.modulTotal} · nilai terakhir {p.nilai[0]?.nilai ?? "-"}</p>
          {(() => {
            const s = p.syaratNaik, lanjut = levelBerikut(p.murid.levelId);
            if (!s || !lanjut) return null;
            const layak = p.modulTotal > 0 && p.modulSelesai === p.modulTotal && (s.rataNilai ?? 0) >= s.nilaiMin
              && (p.kehadiranBulanIni ?? 0) >= s.hadirMin;
            return (
              <form action={naikLevelAction} className={`flex items-center justify-between gap-2 rounded-2xl p-3 ${layak ? "bg-mint-soft" : "bg-bg"}`}>
                <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} /><input type="hidden" name="levelId" value={lanjut.id} />
                <span className="text-sm font-bold">{layak ? `Layak naik ke ${lanjut.nama}` : "Belum memenuhi syarat naik level"}</span>
                <Kirim className="btn btn-sm whitespace-nowrap" disabled={!layak}>Naikkan</Kirim>
              </form>
            );
          })()}
          <form action={nilaiAction} className="flex gap-2">
            <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
            <input name="judul" placeholder="Judul tes" aria-label="Judul tes" className="input" />
            <input name="nilai" type="number" min={0} max={100} required placeholder="Nilai" aria-label="Nilai 0 sampai 100" className="input !w-24 text-center" />
            <Kirim className="btn !px-4">Simpan</Kirim>
          </form>
          {p.modul.some((m) => !m.selesai) && (
            <form action={modulAction} className="flex gap-2">
              <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
              <select name="modulId" aria-label="Modul selesai" className="input">
                {p.modul.filter((m) => !m.selesai).map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
              </select>
              <Kirim className="btn btn-soft !px-4 whitespace-nowrap">Tandai selesai</Kirim>
            </form>
          )}
          <form action={catatanAction} className="space-y-2">
            <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
            <textarea name="isi" rows={2} required placeholder="Catatan untuk orang tua" aria-label="Catatan" className="input" />
            <Kirim className="btn btn-soft w-full">Simpan catatan</Kirim>
          </form>
        </section>
      ))}
    </>
  );
}
