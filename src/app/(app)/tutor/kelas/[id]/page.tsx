import Link from "next/link";
import { InputTanggal } from "@/components/input-tanggal";
import { Kirim } from "@/components/kirim";
import { notFound } from "next/navigation";
import { pertemuanAction, absensiAction, buatMuridAction, catatanAction, imporAction, modulAction, naikLevelAction, nilaiAction } from "@/app/actions";
import { PilihFile } from "@/components/pilih-file";
import { getDb } from "@/db";
import { AccessError, absensiTanggal, daftarLevel, hariIni, listKelas, muridDiKelas, perkembangan, silabus } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";
import { Ikon3D } from "@/components/ikon3d";
import { gayaMapel } from "@/components/mapel";

export default async function KelasPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Awaited<SP> & { tgl?: string }> }) {
  const u = await requireUser("tutor", "admin");
  const { id } = await params;
  const sp = await searchParams;
  const db = getDb();
  const kelasId = Number(id);
  const kelas = (await listKelas(db, u)).find((k) => k.id === kelasId);
  const murid = kelas ? await muridDiKelas(db, u, kelasId).catch((e) => { if (e instanceof AccessError) return null; throw e; }) : null;
  if (!kelas || !murid) notFound();
  const tgl = /^\d{4}-\d{2}-\d{2}$/.test(sp.tgl ?? "") && !Number.isNaN(Date.parse(sp.tgl!)) ? sp.tgl! : hariIni();
  const [absen, detail, semuaLevel, silabusAll] = await Promise.all([absensiTanggal(db, u, kelasId, tgl), Promise.all(murid.map((m) => perkembangan(db, u, m.id))), daftarLevel(db, u), silabus(db, u)]);
  const mapelSemua = [...new Set(semuaLevel.map((l) => l.mapel))];
  return (
    <>
      <Title back={u.role === "admin" ? "/admin" : "/tutor"} ikon="pensil">{kelas.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {murid.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada murid di sesi ini. Tambahkan lewat tombol di bawah.</p>}
      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black">1. Absensi</h2>
          {murid.length > 0 && <span className={`rounded-full px-3 py-1 text-xs font-black ${absen.size ? "bg-mint-soft text-mint" : "bg-sun-soft text-[#8a5a00]"}`}>{absen.size ? "Sudah disimpan" : "Belum diisi"}</span>}
        </div>
        <form key={`t${tgl}`}><label className="label" htmlFor="tanggal">Tanggal</label><InputTanggal id="tanggal" name="tgl" defaultValue={tgl} required otomatis /></form>
        <p className="text-sm font-semibold text-muted">Ganti tanggal untuk melihat atau membetulkan absen hari lain.</p>
      <form key={`a${tgl}${absen.size}`} action={absensiAction} className="space-y-3">
        <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="tanggal" value={tgl} />
        <ul className="divide-y divide-black/5">
          {murid.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 py-2">
              <span className="font-bold">{m.nama}</span>
              <select name={`status_${m.id}`} defaultValue={absen.get(m.id) ?? "hadir"} className="input !w-32" aria-label={`Status ${m.nama}`}>
                <option value="hadir">Hadir</option><option value="izin">Izin</option><option value="sakit">Sakit</option><option value="alfa">Alfa</option>
              </select>
            </li>
          ))}
        </ul>
        {murid.length > 0 && <Kirim name="aksi" value="simpan" className="btn w-full">{absen.size ? "Simpan perubahan absensi" : "Simpan absensi"}</Kirim>}
        {absen.size > 0 && <Kirim name="aksi" value="hapus" konfirmasi="Hapus absensi semua murid di tanggal ini?" className="min-h-10 w-full text-sm font-black text-[#b42318] underline">Hapus absensi tanggal ini</Kirim>}
      </form>
      </section>
      <h2 className="pt-2 font-black">2. Baca, tulis, hitung & catatan per murid</h2>
      <p className="-mt-2 text-sm font-semibold text-muted">Ketuk nama murid untuk mengisi.</p>
      {detail.map((p) => (
        <details key={p.murid.id} id={`m${p.murid.id}`} open={Number(sp.buka) === p.murid.id} className="card scroll-mt-24 p-4">
          <summary className="cursor-pointer">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-lg font-black text-primary">{p.murid.nama.charAt(0)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-black">{p.murid.nama}</span>
              <span className="block text-xs font-bold text-muted">
                {p.mapel.length ? p.mapel.map((m) => `${m.mapel} ${m.modulSelesai}/${m.modulTotal}`).join(" · ") : "Level belum diatur"}
              </span>
            </span>
          </summary>
          <div className="mt-4 space-y-3">
          <Link href={`/anak/${p.murid.id}`} className="inline-flex min-h-11 items-center text-sm font-black text-primary underline">Lihat & betulkan nilai, modul, catatan</Link>
          <form action={pertemuanAction} className="space-y-3 rounded-2xl bg-bg p-3">
            <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
            {(["Baca", "Tulis", "Hitung"] as const).map((mp) => {
              const g = gayaMapel(mp);
              const now = p.mapel.find((x) => x.mapel === mp);
              const berikut = now?.modul.find((x) => !x.selesai);
              const lvMapel = silabusAll.filter((l) => l.mapel === mp);
              return (
                <div key={mp}>
                  <label className={`label !flex items-center gap-2 ${g.teks}`} htmlFor={`${mp}-${p.murid.id}`}>
                    <Ikon3D n={g.ikon} size={22} />{mp}
                    {now && <span className="text-xs font-bold text-muted">· {now.level.nama} {now.modulSelesai}/{now.modulTotal}</span>}
                  </label>
                  <select id={`${mp}-${p.murid.id}`} name={mp.toLowerCase()} defaultValue={0} className="input">
                    <option value={0}>Tidak belajar {mp.toLowerCase()} hari ini</option>
                    {berikut && <option value={berikut.id}>Lanjut: {berikut.nama}</option>}
                    {lvMapel.map((l) => (
                      <optgroup key={l.id} label={l.nama}>
                        {l.modul.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
              );
            })}
            <div>
              <label className="label" htmlFor={`cat-${p.murid.id}`}>Catatan untuk orang tua</label>
              <textarea id={`cat-${p.murid.id}`} name="catatan" rows={2} placeholder="Mis. sudah lancar membaca suku kata" className="input" />
            </div>
            <Kirim className="btn w-full">Simpan hari ini</Kirim>
          </form>
          <details className="rounded-2xl bg-bg p-3">
            <summary className="cursor-pointer text-sm font-black text-primary">Nilai tes & naik level</summary>
            <div className="mt-3 space-y-3">
          {p.mapel.map((m) => {
            const g = gayaMapel(m.mapel);
            const sisa = m.modul.filter((x) => !x.selesai);
            return (
              <div key={m.mapel} className={`space-y-2 rounded-2xl p-3 ${g.tile}`}>
                <div className="flex items-center gap-2">
                  <Ikon3D n={g.ikon} size={28} />
                  <span className={`flex-1 font-black ${g.teks}`}>{m.mapel} <span className="text-ink">· {m.level.nama}</span></span>
                  <span className="text-xs font-black text-muted">{m.modulSelesai}/{m.modulTotal}</span>
                </div>
                {sisa.length > 0 ? (
                  <form action={modulAction} className="flex gap-2">
                    <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
                    <select name="modulId" aria-label={`Modul ${m.mapel} yang selesai`} className="input">
                      {sisa.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
                    </select>
                    <Kirim className="btn btn-sm !min-h-[54px] whitespace-nowrap">Selesai</Kirim>
                  </form>
                ) : <p className="text-sm font-bold">Semua modul level ini selesai.</p>}
                {m.levelBerikut && (
                  <form action={naikLevelAction} className="flex items-center justify-between gap-2">
                    <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} /><input type="hidden" name="levelId" value={m.levelBerikut.id} />
                    <span className="text-xs font-bold">{m.layakNaik ? `Layak naik ke ${m.levelBerikut.nama}` : `Naik ke ${m.levelBerikut.nama} bila syarat terpenuhi`}</span>
                    <Kirim className="btn btn-sm whitespace-nowrap" disabled={!m.layakNaik}>Naikkan</Kirim>
                  </form>
                )}
              </div>
            );
          })}
          <form action={nilaiAction} className="space-y-2 rounded-2xl bg-bg p-3">
            <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
            <div className="flex gap-2">
              {p.mapel.length > 1 && (
                <select name="levelId" aria-label="Mata pelajaran" className="input !w-32">
                  {p.mapel.map((m) => <option key={m.level.id} value={m.level.id}>{m.mapel}</option>)}
                </select>
              )}
              <input name="judul" placeholder="Judul tes" aria-label="Judul tes" className="input" />
            </div>
            <div className="flex gap-2">
              <input name="nilai" type="number" min={0} max={100} required placeholder="Nilai 0-100" aria-label="Nilai 0 sampai 100" className="input text-center" />
              <Kirim className="btn !px-5">Simpan nilai</Kirim>
            </div>
          </form>
          <details className="rounded-2xl bg-white p-3">
            <summary className="cursor-pointer text-sm font-black text-primary">Atur level (murid baru / pindah level)</summary>
            <form action={naikLevelAction} className="mt-2 flex gap-2">
              <input type="hidden" name="kelasId" value={kelasId} /><input type="hidden" name="muridId" value={p.murid.id} />
              <select name="levelId" aria-label="Pilih level" className="input" required defaultValue="">
                <option value="" disabled>Pilih level</option>
                {mapelSemua.map((mp) => (
                  <optgroup key={mp} label={mp}>
                    {semuaLevel.filter((l) => l.mapel === mp).map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}
                  </optgroup>
                ))}
              </select>
              <Kirim className="btn btn-sm btn-soft !min-h-[54px] whitespace-nowrap">Simpan</Kirim>
            </form>
          </details>
            </div>
          </details>
          </div>
        </details>
      ))}
      <h2 className="pt-2 font-black">Murid baru?</h2>
      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah murid ke sesi ini</summary>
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
          <Kirim className="btn btn-soft w-full">Impor ke sesi ini</Kirim>
        </form>
      </details>
    </>
  );
}
