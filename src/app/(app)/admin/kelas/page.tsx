import {
  anggotaKelasAction, buatJadwalAction, buatKelasAction, buatLevelAction, buatModulAction,
  hapusJadwalAction, hapusModulAction, syaratLevelAction, ubahKelasAction,
} from "@/app/actions";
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
      <Title back="/admin">Kelas & Level</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <section className="space-y-3">
        <h2 className="text-xl font-black">Level & modul</h2>
        <p className="text-sm font-semibold text-muted">Murid layak naik level bila semua modul selesai, rata-rata nilai dan kehadiran memenuhi syarat.</p>
        {s.level.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada level. Tambahkan level pertama di bawah.</p>}
        {s.level.map((l) => (
          <details key={l.id} className="card p-4">
            <summary className="cursor-pointer">
              <span className="font-black">{l.nama}</span>
              <span className="ml-2 text-sm font-semibold text-muted">{l.modul.length} modul · nilai ≥ {l.nilaiMin} · hadir ≥ {l.hadirMin}%</span>
            </summary>
            <div className="mt-4 space-y-4">
              <ol className="space-y-2">
                {l.modul.map((m, i) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 rounded-2xl bg-bg px-3 py-2">
                    <span className="font-bold">{i + 1}. {m.nama}</span>
                    <form action={hapusModulAction}><input type="hidden" name="id" value={m.id} /><button className="btn btn-sm btn-warn" aria-label={`Hapus ${m.nama}`}>Hapus</button></form>
                  </li>
                ))}
              </ol>
              <form action={buatModulAction} className="space-y-2">
                <input type="hidden" name="levelId" value={l.id} />
                <label className="label" htmlFor={`m${l.id}`}>Tambah modul (satu per baris)</label>
                <textarea id={`m${l.id}`} name="nama" rows={3} required className="input" placeholder="Nama modul" />
                <button className="btn btn-sm w-full">Tambah modul</button>
              </form>
              <form action={syaratLevelAction} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <input type="hidden" name="id" value={l.id} />
                <div><label className="label text-sm" htmlFor={`n${l.id}`}>Nilai min</label><input id={`n${l.id}`} name="nilaiMin" type="number" min={0} max={100} defaultValue={l.nilaiMin} className="input" /></div>
                <div><label className="label text-sm" htmlFor={`h${l.id}`}>Hadir min %</label><input id={`h${l.id}`} name="hadirMin" type="number" min={0} max={100} defaultValue={l.hadirMin} className="input" /></div>
                <button className="btn btn-sm btn-soft !min-h-[52px]">Simpan</button>
              </form>
            </div>
          </details>
        ))}
        <form action={buatLevelAction} className="card grid grid-cols-2 gap-2 p-4">
          <div className="col-span-2"><label className="label" htmlFor="lvNama">Level baru</label><input id="lvNama" name="nama" required className="input" placeholder="Nama level" /></div>
          <div><label className="label text-sm" htmlFor="lvN">Nilai min</label><input id="lvN" name="nilaiMin" type="number" min={0} max={100} defaultValue={75} className="input" /></div>
          <div><label className="label text-sm" htmlFor="lvH">Hadir min %</label><input id="lvH" name="hadirMin" type="number" min={0} max={100} defaultValue={80} className="input" /></div>
          <button className="btn col-span-2">Tambah level</button>
        </form>
      </section>

      <section className="space-y-3 pt-2">
        <h2 className="text-xl font-black">Kelas, guru & jadwal</h2>
        {s.tutor.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada guru. Buat akun guru di menu Akun dulu.</p>}
        {s.kelas.map((k) => {
          const bisaMasuk = murid.filter((m) => !k.murid.some((a) => a.muridId === m.id));
          return (
            <details key={k.id} className="card p-4">
              <summary className="cursor-pointer">
                <span className="font-black">{k.nama}</span>
                <span className="ml-2 text-sm font-semibold text-muted">{k.tutor} · {k.levelId ? levelNama.get(k.levelId) : "tanpa level"} · {k.murid.length} murid</span>
              </summary>
              <div className="mt-4 space-y-5">
                <form action={ubahKelasAction} className="grid grid-cols-2 gap-2">
                  <input type="hidden" name="id" value={k.id} />
                  <select name="tutorId" defaultValue={k.tutorId} aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
                  <select name="levelId" defaultValue={k.levelId ?? 0} aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
                  <button className="btn btn-sm btn-soft col-span-2">Simpan guru & level</button>
                </form>

                <div className="space-y-2">
                  <h3 className="font-extrabold">Jadwal</h3>
                  {k.jadwal.length === 0 && <p className="text-sm font-semibold text-muted">Belum ada jadwal.</p>}
                  {k.jadwal.map((j) => (
                    <div key={j.id} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2">
                      <span className="font-bold">{HARI[j.hari]}, {j.jamMulai}-{j.jamSelesai}</span>
                      <form action={hapusJadwalAction}><input type="hidden" name="id" value={j.id} /><button className="btn btn-sm btn-warn">Hapus</button></form>
                    </div>
                  ))}
                  <form action={buatJadwalAction} className="grid grid-cols-3 gap-2">
                    <input type="hidden" name="kelasId" value={k.id} />
                    <select name="hari" aria-label="Hari" className="input">{HARI.slice(1).map((h, i) => <option key={h} value={i + 1}>{h}</option>)}</select>
                    <input name="jamMulai" type="time" required defaultValue="15:00" aria-label="Jam mulai" className="input" />
                    <input name="jamSelesai" type="time" required defaultValue="16:30" aria-label="Jam selesai" className="input" />
                    <button className="btn btn-sm col-span-3">Tambah jadwal</button>
                  </form>
                </div>

                <div className="space-y-2">
                  <h3 className="font-extrabold">Murid di kelas</h3>
                  {k.murid.map((m) => (
                    <div key={m.muridId} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2">
                      <span className="font-bold">{m.nama}</span>
                      <form action={anggotaKelasAction}>
                        <input type="hidden" name="kelasId" value={k.id} /><input type="hidden" name="muridId" value={m.muridId} />
                        <button name="aksi" value="keluar" className="btn btn-sm btn-warn">Keluarkan</button>
                      </form>
                    </div>
                  ))}
                  {bisaMasuk.length > 0 && (
                    <form action={anggotaKelasAction} className="flex gap-2">
                      <input type="hidden" name="kelasId" value={k.id} />
                      <select name="muridId" aria-label="Pilih murid" className="input">{bisaMasuk.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}</select>
                      <button className="btn btn-sm !min-h-[52px] whitespace-nowrap">Masukkan</button>
                    </form>
                  )}
                </div>
              </div>
            </details>
          );
        })}
        {s.tutor.length > 0 && (
          <form action={buatKelasAction} className="card space-y-2 p-4">
            <label className="label" htmlFor="kNama">Kelas baru</label>
            <input id="kNama" name="nama" required className="input" placeholder="Nama kelas" />
            <div className="grid grid-cols-2 gap-2">
              <select name="tutorId" aria-label="Guru" className="input">{s.tutor.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
              <select name="levelId" aria-label="Level" className="input"><option value={0}>Tanpa level</option>{s.level.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
            </div>
            <button className="btn w-full">Tambah kelas</button>
          </form>
        )}
      </section>
    </>
  );
}
