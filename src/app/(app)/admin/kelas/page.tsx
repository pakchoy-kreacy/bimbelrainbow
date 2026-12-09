import { Kirim } from "@/components/kirim";
import {
  anggotaKelasAction, buatJadwalAction, buatKelasAction, buatLevelAction, buatModulAction,
  buatSesiStandarAction, ubahLevelAction, ubahModulAction, hapusJadwalAction, hapusModulAction, pasangKurikulumAction, syaratLevelAction, ubahKelasAction,
} from "@/app/actions";
import { Ikon3D } from "@/components/ikon3d";
import { gayaMapel } from "@/components/mapel";
import { getDb } from "@/db";
import { listMurid, strukturBelajar } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, HARI, Title, type SP } from "@/components/ui";

export default async function KelasAdmin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [s, murid] = await Promise.all([strukturBelajar(db, u), listMurid(db, u)]);
  const levelNama = new Map(s.level.map((l) => [l.id, l.nama]));
  return (
    <>
      <Title back="/admin" ikon="buku">Sesi & level</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <section className="space-y-3">
        <h2 className="text-xl font-black">Level & modul</h2>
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
          <details key={l.id} className="card p-4">
            <summary className="cursor-pointer"><div><div className="font-black">{l.nama}</div><div className="text-sm font-semibold text-muted">{l.modul.length} modul · nilai ≥ {l.nilaiMin} · hadir ≥ {l.hadirMin}%</div></div></summary>
            <div className="mt-4 space-y-4">
              <ol className="space-y-2">
                {l.modul.map((m, i) => (
                  <li key={m.id} className="rounded-2xl bg-bg p-2">
                    <form action={ubahModulAction} className="flex flex-wrap items-center gap-1.5">
                      <input type="hidden" name="id" value={m.id} />
                      <span className="w-6 shrink-0 text-center text-sm font-black text-muted">{i + 1}</span>
                      <input name="nama" defaultValue={m.nama} aria-label={`Nama modul ${i + 1}`} className="input !min-h-10 min-w-0 flex-1 !px-3 text-sm" />
                      <span className="basis-full" aria-hidden />
                      <span className="w-6 shrink-0" aria-hidden />
                      <Kirim name="aksi" value="simpan" className="btn btn-sm btn-soft !min-h-10 !px-2.5" aria-label="Simpan nama">Simpan</Kirim>
                      <Kirim name="aksi" value="naik" className="btn btn-sm btn-soft !min-h-10 !px-2.5" disabled={i === 0} aria-label="Geser ke atas">&uarr;</Kirim>
                      <Kirim name="aksi" value="turun" className="btn btn-sm btn-soft !min-h-10 !px-2.5" disabled={i === l.modul.length - 1} aria-label="Geser ke bawah">&darr;</Kirim>
                    </form>
                    <form action={hapusModulAction} className="-mt-9 text-right"><input type="hidden" name="id" value={m.id} /><Kirim className="btn btn-sm btn-warn !min-h-10 !px-2.5" aria-label={`Hapus ${m.nama}`}>Hapus</Kirim></form>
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
                  <Kirim name="aksi" value="hapus" className="btn btn-sm btn-warn">Hapus level</Kirim>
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
      </section>

      <section className="space-y-3 pt-2">
        <h2 className="text-xl font-black">Sesi, guru & jadwal</h2>
        {s.tutor.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada guru. Buat akun guru di menu Akun dulu.</p>}
        {s.tutor.length > 0 && !["sesi 1", "sesi 2", "sesi 3", "sesi 4", "sesi 5"].every((n) => s.kelas.some((k) => k.nama.toLowerCase() === n)) && (
          <form action={buatSesiStandarAction} className="card space-y-2 p-4">
            <p className="font-black">Buat Sesi 1 sampai Sesi 5 sekaligus</p>
            <div className="flex gap-2">
              <select name="tutorId" aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
              <Kirim className="btn btn-sun !min-h-[54px] whitespace-nowrap">Buat</Kirim>
            </div>
            <p className="text-sm font-semibold text-muted">Guru bisa diganti per sesi setelah dibuat.</p>
          </form>
        )}
        {s.kelas.map((k) => {
          const bisaMasuk = murid.filter((m) => !k.murid.some((a) => a.muridId === m.id));
          return (
            <details key={k.id} className="card p-4">
              <summary className="cursor-pointer"><div><div className="font-black">{k.nama}</div><div className="text-sm font-semibold text-muted">{k.tutor} · {k.levelId ? levelNama.get(k.levelId) : "tanpa level"} · {k.murid.length} murid</div></div></summary>
              <div className="mt-4 space-y-5">
                <form action={ubahKelasAction} className="grid grid-cols-2 gap-2">
                  <input type="hidden" name="id" value={k.id} />
                  <select name="tutorId" defaultValue={k.tutorId} aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
                  <select name="levelId" defaultValue={k.levelId ?? 0} aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
                  <Kirim className="btn btn-sm btn-soft col-span-2">Simpan guru & level</Kirim>
                </form>

                <div className="space-y-2">
                  <h3 className="font-extrabold">Jadwal</h3>
                  {k.jadwal.length === 0 && <p className="text-sm font-semibold text-muted">Belum ada jadwal.</p>}
                  {k.jadwal.map((j) => (
                    <div key={j.id} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2">
                      <span className="font-bold">{HARI[j.hari]}, {j.jamMulai}-{j.jamSelesai}</span>
                      <form action={hapusJadwalAction}><input type="hidden" name="id" value={j.id} /><Kirim className="btn btn-sm btn-warn">Hapus</Kirim></form>
                    </div>
                  ))}
                  <form action={buatJadwalAction} className="grid grid-cols-3 gap-2">
                    <input type="hidden" name="kelasId" value={k.id} />
                    <select name="hari" aria-label="Hari" className="input">{HARI.slice(1).map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select>
                    <input name="jamMulai" type="time" required defaultValue="15:00" aria-label="Jam mulai" className="input" />
                    <input name="jamSelesai" type="time" required defaultValue="16:30" aria-label="Jam selesai" className="input" />
                    <Kirim className="btn btn-sm col-span-3">Tambah jadwal</Kirim>
                  </form>
                </div>

                <div className="space-y-2">
                  <h3 className="font-extrabold">Murid di sesi</h3>
                  {k.murid.map((m) => (
                    <div key={m.muridId} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2">
                      <span className="font-bold">{m.nama}</span>
                      <form action={anggotaKelasAction}>
                        <input type="hidden" name="kelasId" value={k.id} /><input type="hidden" name="muridId" value={m.muridId} />
                        <Kirim name="aksi" value="keluar" className="btn btn-sm btn-warn">Keluarkan</Kirim>
                      </form>
                    </div>
                  ))}
                  {bisaMasuk.length > 0 && (
                    <form action={anggotaKelasAction} className="flex gap-2">
                      <input type="hidden" name="kelasId" value={k.id} />
                      <select name="muridId" aria-label="Pilih murid" className="input">{bisaMasuk.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}</select>
                      <Kirim className="btn btn-sm !min-h-[52px] whitespace-nowrap">Masukkan</Kirim>
                    </form>
                  )}
                </div>
              </div>
            </details>
          );
        })}
        {s.tutor.length > 0 && (
          <form action={buatKelasAction} className="card space-y-2 p-4">
            <label className="label" htmlFor="kNama">Sesi baru</label>
            <input id="kNama" name="nama" required className="input" placeholder="Nama sesi" />
            <div className="grid grid-cols-2 gap-2">
              <select name="tutorId" aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
              <select name="levelId" aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
            </div>
            <Kirim className="btn w-full">Tambah sesi</Kirim>
          </form>
        )}
      </section>
    </>
  );
}
