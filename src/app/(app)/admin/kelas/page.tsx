import Link from "next/link";
import { Kirim } from "@/components/kirim";
import {
  anggotaKelasAction, buatJadwalAction, buatKelasAction, buatLevelAction, buatModulAction,
  buatSesiStandarAction, ubahLevelAction, ubahModulAction, hapusKelasAction, jadwalAction, hapusModulAction, pasangKurikulumAction, syaratLevelAction, ubahKelasAction,
} from "@/app/actions";
import { Ikon } from "@/components/icons";
import { TombolUbah } from "@/components/tombol-ubah";
import { Ikon3D } from "@/components/ikon3d";
import { gayaMapel } from "@/components/mapel";
import { getDb } from "@/db";
import { listMurid, strukturBelajar } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, HARI, Title, type SP } from "@/components/ui";

export default async function KelasAdmin({ searchParams }: { searchParams: Promise<Awaited<SP> & { tab?: string }> }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [s, murid] = await Promise.all([strukturBelajar(db, u), listMurid(db, u)]);
  const levelNama = new Map(s.level.map((l) => [l.id, l.nama]));
  const tabLevel = sp.tab === "level";
  const buka = Number(sp.buka) || 0;
  const urut = (a: string, b: string) => a.localeCompare(b, "id", { numeric: true });
  const namaMurid = new Set(murid.map((m) => m.nama.toLowerCase()));
  const sesi = [...s.kelas].sort((a, b) => urut(a.nama, b.nama));
  const kosong = sesi.filter((k) => !k.murid.length && !k.jadwal.length && !k.riwayat);
  const punyaSesi = new Set(s.kelas.flatMap((k) => k.murid.map((m) => m.muridId)));
  const tanpaSesi = murid.filter((m) => !punyaSesi.has(m.id));
  const pilihHari = HARI.slice(1).map((h, i) => <option key={h} value={i + 1}>{h}</option>);
  return (
    <>
      <Title back="/admin" ikon="buku">Sesi & level</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <nav className="grid grid-cols-2 gap-1 rounded-[1.25rem] bg-primary-soft p-1.5" aria-label="Bagian">
        {([["/admin/kelas", "Sesi", !tabLevel], ["/admin/kelas?tab=level", "Level & modul", tabLevel]] as const).map(([href, teks, aktif]) => (
          <Link key={href} href={href} aria-current={aktif ? "page" : undefined}
            className={`rounded-2xl py-3 text-center font-black ${aktif ? "bg-primary text-white shadow-[0_3px_0_var(--primary-dark)]" : "text-primary"}`}>{teks}</Link>
        ))}
      </nav>

      {!tabLevel && <section className="space-y-3">
        {s.tutor.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada guru. Buat akun guru di menu Akun dulu.</p>}
        {s.tutor.length > 0 && s.kelas.length === 0 && (
          <form action={buatSesiStandarAction} className="card space-y-2 p-4">
            <p className="font-black">Buat Sesi 1 sampai Sesi 5 sekaligus</p>
            <div className="flex gap-2">
              <select name="tutorId" aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
              <Kirim className="btn btn-sun !min-h-[54px] whitespace-nowrap">Buat</Kirim>
            </div>
            <p className="text-sm font-semibold text-muted">Guru bisa diganti per sesi setelah dibuat.</p>
          </form>
        )}
        {s.tutor.length > 0 && (
          <details className="card p-5">
            <summary className="cursor-pointer text-lg font-black">Tambah sesi</summary>
            <form action={buatKelasAction} className="mt-4 space-y-2">
              <label className="label" htmlFor="kNama">Nama sesi</label>
              <input id="kNama" name="nama" required className="input" placeholder="Mis. Sesi 5a" />
              <p className="text-sm font-semibold text-muted">Isi nama sesinya, bukan nama anak. Anak dimasukkan setelah sesi dibuat.</p>
              <div className="grid grid-cols-2 gap-2">
                <select name="tutorId" aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
                <select name="levelId" aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
              </div>
              <Kirim className="btn w-full">Tambah sesi</Kirim>
            </form>
          </details>
        )}
        {kosong.length > 1 && (
          <details className="card border-2 border-sun p-4">
            <summary className="cursor-pointer"><span><span className="block font-black">{kosong.length} sesi kosong</span><span className="block text-sm font-semibold text-muted">Tanpa murid, jadwal, dan absen. Ketuk untuk menghapus sekaligus.</span></span></summary>
            <form action={hapusKelasAction} className="mt-3 space-y-3">
              <p className="text-sm font-semibold text-muted">Yang memakai nama murid sudah dicentang. Data muridnya sendiri tidak ikut terhapus.</p>
              <div className="grid grid-cols-2 gap-2">
                {kosong.map((k) => (
                  <label key={k.id} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl bg-bg px-3 py-2 font-bold has-[:checked]:bg-sun-soft">
                    <input type="checkbox" name="id" value={k.id} defaultChecked={namaMurid.has(k.nama.toLowerCase())} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                    <span className="min-w-0 truncate">{k.nama}</span>
                  </label>
                ))}
              </div>
              <Kirim konfirmasi="Hapus semua sesi yang dicentang?" className="btn btn-warn w-full">Hapus sesi yang dicentang</Kirim>
            </form>
          </details>
        )}
        {tanpaSesi.length > 0 && s.kelas.length > 0 && <p className="rounded-2xl bg-sun-soft p-4 text-sm font-bold">{tanpaSesi.length} murid belum masuk sesi. Buka sesinya, lalu ketuk Tambah murid.</p>}

        {sesi.length > 0 && <h2 className="font-black">{sesi.length} sesi</h2>}
        {sesi.length > 0 && <ul className="card divide-y divide-line overflow-hidden p-0">
        {sesi.map((k) => {
          const bisaMasuk = murid.filter((m) => !k.murid.some((a) => a.muridId === m.id))
            .sort((a, b) => Number(punyaSesi.has(a.id)) - Number(punyaSesi.has(b.id)) || urut(a.nama, b.nama));
          return (
            <li key={k.id} id={`b${k.id}`} className="relative scroll-mt-24">
            <div className="absolute right-11 top-3 z-10 flex gap-1.5">
              <TombolUbah target={`ubah${k.id}`} label={`Ubah sesi ${k.nama}`} />
              <form action={hapusKelasAction}><input type="hidden" name="id" value={k.id} />
                {/* Sesi beriwayat: tanpa konfirmasi, server langsung menjelaskan alasannya. */}
                <Kirim title="Hapus" aria-label={`Hapus sesi ${k.nama}`} className={`grid h-11 w-11 place-items-center rounded-2xl active:scale-90 ${k.riwayat ? "bg-line/60 text-muted" : "bg-[#ffe1e1] text-[#b42318]"}`}
                  konfirmasi={k.riwayat ? undefined : `Hapus sesi ${k.nama}?${k.murid.length ? ` ${k.murid.length} murid di dalamnya hanya keluar dari sesi, tidak terhapus.` : ""}`}><Ikon n="sampah" className="h-5 w-5" /></Kirim></form>
            </div>
            <details open={buka === k.id}>
              <summary className="cursor-pointer px-4 py-3.5"><span className="min-w-0 flex-1 pr-28"><span className="block truncate font-black">{k.nama}</span><span className="block text-sm font-semibold text-muted">{k.tutor} · {k.murid.length} murid{k.levelId ? ` · ${levelNama.get(k.levelId)}` : ""}</span></span></summary>
              <div className="space-y-5 bg-bg px-4 pb-4 pt-3">
                <details className="rounded-2xl bg-white p-3">
                  <summary className="cursor-pointer font-black text-primary">Ubah nama, guru & level</summary>
                <form action={ubahKelasAction} id={`ubah${k.id}`} className="mt-3 grid grid-cols-2 gap-2">
                  <input type="hidden" name="id" value={k.id} />
                  <input name="nama" defaultValue={k.nama} required aria-label="Nama sesi" className="input col-span-2" />
                  <select name="tutorId" defaultValue={k.tutorId} aria-label="Guru" className="input">
                    {!s.tutor.some((t) => t.id === k.tutorId) && <option value={k.tutorId}>{k.tutor}</option>}
                    {s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
                  <select name="levelId" defaultValue={k.levelId ?? 0} aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
                  <Kirim className="btn btn-sm col-span-2">Simpan</Kirim>
                </form>
                </details>
                <div className="space-y-2">
                  <h3 className="font-extrabold">Murid</h3>
                  {k.murid.length === 0 && <p className="text-sm font-semibold text-muted">Belum ada murid.</p>}
                  {k.murid.map((m) => (
                    <div key={m.muridId} className="flex items-center justify-between rounded-2xl bg-white px-3 py-2">
                      <span className="font-bold">{m.nama}</span>
                      <form action={anggotaKelasAction}>
                        <input type="hidden" name="kelasId" value={k.id} /><input type="hidden" name="muridId" value={m.muridId} />
                        <Kirim name="aksi" value="keluar" className="btn btn-sm btn-warn">Keluarkan</Kirim>
                      </form>
                    </div>
                  ))}
                  {bisaMasuk.length > 0 && (
                    <details className="rounded-2xl bg-white p-3">
                      <summary className="cursor-pointer font-black text-primary">Tambah murid</summary>
                      <form action={anggotaKelasAction} className="mt-3 space-y-3">
                        <input type="hidden" name="kelasId" value={k.id} />
                        <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">
                          {bisaMasuk.map((m) => (
                            <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl bg-bg px-3 py-1.5 has-[:checked]:bg-primary-soft">
                              <input type="checkbox" name="muridId" value={m.id} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                              <span className="min-w-0"><span className="block truncate font-bold">{m.nama}</span>{!punyaSesi.has(m.id) && <span className="block text-xs font-bold text-[#8a5a00]">Belum ada sesi</span>}</span>
                            </label>
                          ))}
                        </div>
                        <Kirim className="btn w-full">Masukkan yang dicentang</Kirim>
                      </form>
                    </details>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="font-extrabold">Jadwal</h3>
                  <p className="text-sm font-semibold text-muted">Berlaku untuk semua murid sesi ini. Jadwal anak yang berbeda diatur di <Link href="/admin/murid" className="font-black text-primary underline">Murid</Link>, tombol Jadwal les.</p>
                  {k.jadwal.length === 0 && <p className="text-sm font-semibold text-muted">Belum ada jadwal.</p>}
                  {k.jadwal.map((j) => (
                    <details key={j.id} className="rounded-2xl bg-white p-3">
                      <summary className="cursor-pointer font-bold">{HARI[j.hari]}, {j.jamMulai}-{j.jamSelesai}</summary>
                      <form action={jadwalAction} className="mt-3 grid grid-cols-2 gap-2">
                        <input type="hidden" name="id" value={j.id} /><input type="hidden" name="kelasId" value={k.id} />
                        <select name="hari" defaultValue={j.hari} aria-label="Hari" className="input col-span-2">{pilihHari}</select>
                        <input name="jamMulai" type="time" required defaultValue={j.jamMulai} aria-label="Jam mulai" className="input" />
                        <input name="jamSelesai" type="time" required defaultValue={j.jamSelesai} aria-label="Jam selesai" className="input" />
                        <Kirim name="aksi" value="simpan" className="btn btn-sm">Simpan</Kirim>
                        <Kirim name="aksi" value="hapus" formNoValidate konfirmasi={`Hapus jadwal ${HARI[j.hari]} ${j.jamMulai}?`} className="btn btn-sm btn-warn">Hapus</Kirim>
                      </form>
                    </details>
                  ))}
                  <details className="rounded-2xl bg-white p-3">
                    <summary className="cursor-pointer font-black text-primary">Tambah jadwal</summary>
                    <form action={buatJadwalAction} className="mt-3 grid grid-cols-2 gap-2">
                      <input type="hidden" name="kelasId" value={k.id} />
                      <select name="hari" aria-label="Hari" className="input col-span-2">{pilihHari}</select>
                      <input name="jamMulai" type="time" required defaultValue="15:00" aria-label="Jam mulai" className="input" />
                      <input name="jamSelesai" type="time" required defaultValue="16:30" aria-label="Jam selesai" className="input" />
                      <Kirim className="btn btn-sm col-span-2">Simpan jadwal</Kirim>
                    </form>
                  </details>
                </div>
              </div>
            </details>
            </li>
          );
        })}
        </ul>}
      </section>}
      {tabLevel && <section className="space-y-3">
        <form action={pasangKurikulumAction} className="card flex items-center gap-3 p-4">
          <Ikon3D n="buku" size={44} />
          <div className="flex-1">
            <p className="font-black">Kurikulum Bimba Baca, Tulis, Hitung</p>
            <p className="text-sm font-semibold text-muted">Isi otomatis semua level & modul dari catatan bimbel. Level yang sudah ada tidak diubah.</p>
          </div>
          <Kirim className="btn btn-sun btn-sm shrink-0">Pasang</Kirim>
        </form>
        <p className="text-sm font-semibold text-muted">Murid layak naik level bila semua modul selesai, rata-rata nilai dan kehadiran memenuhi syarat.</p>
        {s.level.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada level. Tambahkan level pertama di bawah.</p>}
        {[...new Set(s.level.map((l) => l.mapel))].map((mp) => (
          <div key={mp} className="space-y-2">
            <h3 className={`flex items-center gap-2 pt-1 font-black ${gayaMapel(mp).teks}`}><Ikon3D n={gayaMapel(mp).ikon} size={26} />{mp}</h3>
        {s.level.filter((l) => l.mapel === mp).map((l) => (
          <details key={l.id} id={`b${l.id}`} open={buka === l.id} className="card scroll-mt-24 p-4">
            <summary className="cursor-pointer"><div><div className="font-black">{l.nama}</div><div className="text-sm font-semibold text-muted">{l.modul.length} modul · nilai ≥ {l.nilaiMin} · hadir ≥ {l.hadirMin}%</div></div></summary>
            <div className="mt-4 space-y-4">
              <ol className="space-y-2">
                {l.modul.map((m, i) => (
                  <li key={m.id} className="rounded-2xl bg-bg p-2">
                    <form action={ubahModulAction} className="flex flex-wrap items-center gap-1.5">
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="levelId" value={l.id} />
                      <span className="w-6 shrink-0 text-center text-sm font-black text-muted">{i + 1}</span>
                      <input name="nama" defaultValue={m.nama} aria-label={`Nama modul ${i + 1}`} className="input !min-h-10 min-w-0 flex-1 !px-3 text-sm" />
                      <span className="basis-full" aria-hidden />
                      <span className="w-6 shrink-0" aria-hidden />
                      <Kirim name="aksi" value="simpan" className="btn btn-sm btn-soft !min-h-10 !px-2.5" aria-label="Simpan nama">Simpan</Kirim>
                      <Kirim name="aksi" value="naik" className="btn btn-sm btn-soft !min-h-10 !px-2.5" disabled={i === 0} aria-label="Geser ke atas">&uarr;</Kirim>
                      <Kirim name="aksi" value="turun" className="btn btn-sm btn-soft !min-h-10 !px-2.5" disabled={i === l.modul.length - 1} aria-label="Geser ke bawah">&darr;</Kirim>
                    </form>
                    <form action={hapusModulAction} className="-mt-9 text-right"><input type="hidden" name="id" value={m.id} /><input type="hidden" name="levelId" value={l.id} /><Kirim konfirmasi={`Hapus modul ${m.nama}?`} className="btn btn-sm btn-warn !min-h-10 !px-2.5" aria-label={`Hapus ${m.nama}`}>Hapus</Kirim></form>
                  </li>
                ))}
              </ol>
              <form action={buatModulAction} className="space-y-2">
                <input type="hidden" name="levelId" value={l.id} />
                <label className="label" htmlFor={`m${l.id}`}>Tambah modul (satu per baris)</label>
                <textarea id={`m${l.id}`} name="nama" rows={3} required className="input" placeholder="Nama modul" />
                <Kirim className="btn btn-sm w-full">Tambah modul</Kirim>
              </form>
              <form action={syaratLevelAction} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <input type="hidden" name="id" value={l.id} />
                <div><label className="label text-sm" htmlFor={`n${l.id}`}>Nilai min</label><input id={`n${l.id}`} name="nilaiMin" type="number" min={0} max={100} defaultValue={l.nilaiMin} className="input" /></div>
                <div><label className="label text-sm" htmlFor={`h${l.id}`}>Hadir min %</label><input id={`h${l.id}`} name="hadirMin" type="number" min={0} max={100} defaultValue={l.hadirMin} className="input" /></div>
                <Kirim className="btn btn-sm btn-soft !min-h-[52px]">Simpan</Kirim>
              </form>
              <form action={ubahLevelAction} className="space-y-2 border-t-2 border-dashed border-line pt-3">
                <input type="hidden" name="id" value={l.id} />
                <p className="text-sm font-black">Ubah level</p>
                <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
                  <input name="nama" defaultValue={l.nama} required aria-label="Nama level" className="input" />
                  <input name="mapel" defaultValue={l.mapel} required list="daftarMapel" aria-label="Mata pelajaran" className="input" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Kirim name="aksi" value="simpan" className="btn btn-sm btn-soft">Simpan level</Kirim>
                  <Kirim name="aksi" value="hapus" konfirmasi={`Hapus level ${l.nama}?`} className="btn btn-sm btn-warn">Hapus level</Kirim>
                </div>
              </form>
            </div>
          </details>
        ))}
          </div>
        ))}
        <form action={buatLevelAction} className="card grid grid-cols-2 gap-2 p-4">
          <div className="col-span-2"><label className="label" htmlFor="lvNama">Level baru</label><input id="lvNama" name="nama" required className="input" placeholder="Mis. Baca Lv 4" /></div>
          <div className="col-span-2"><label className="label text-sm" htmlFor="lvMapel">Mata pelajaran</label>
            <input id="lvMapel" name="mapel" list="daftarMapel" required defaultValue="Baca" className="input" />
            <datalist id="daftarMapel"><option value="Baca" /><option value="Tulis" /><option value="Hitung" /></datalist></div>
          <div><label className="label text-sm" htmlFor="lvN">Nilai min</label><input id="lvN" name="nilaiMin" type="number" min={0} max={100} defaultValue={75} className="input" /></div>
          <div><label className="label text-sm" htmlFor="lvH">Hadir min %</label><input id="lvH" name="hadirMin" type="number" min={0} max={100} defaultValue={80} className="input" /></div>
          <Kirim className="btn col-span-2">Tambah level</Kirim>
        </form>
      </section>}
    </>
  );
}
