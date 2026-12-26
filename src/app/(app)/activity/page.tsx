import Link from "next/link";
import { buatKegiatanAction, hapusKegiatanAction, ubahKegiatanAction } from "@/app/actions";
import { getDb } from "@/db";
import { hariIni, listKegiatan, listKelas } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";
import { Kirim } from "@/components/kirim";
import { InputTanggal } from "@/components/input-tanggal";
import { Ikon3D } from "@/components/ikon3d";

const tgl = (t: string) => new Date(t + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

export default async function Activity({ searchParams }: { searchParams: SP }) {
  const u = await requireUser();
  const sp = await searchParams;
  const db = getDb();
  const [semua, kelas] = await Promise.all([listKegiatan(db, u), u.role === "ortu" ? [] : listKelas(db, u)]);
  const hari = hariIni();
  const batasLalu = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const kelompok = [
    { judul: "Hari ini", isi: semua.filter((k) => k.tanggal === hari) },
    { judul: "Akan datang", isi: semua.filter((k) => k.tanggal > hari).reverse() },
    { judul: "Sudah lewat (30 hari)", isi: semua.filter((k) => k.tanggal < hari && k.tanggal >= batasLalu) },
  ];
  const staf = u.role !== "ortu";
  return (
    <>
      <Title back={u.role === "ortu" ? "/beranda" : "/profil"} ikon="palet">Activity Time</Title>
      <Flash err={sp.err} msg={sp.msg} />

      {u.role === "tutor" && kelas.length === 0 && <p className="card p-4 font-semibold text-muted">Anda belum punya sesi. Minta admin memasangkan sesi dulu untuk menambah kegiatan.</p>}
      {staf && (u.role === "admin" || kelas.length > 0) && (
        <details className="card p-5">
          <summary className="cursor-pointer text-lg font-black">Tambah kegiatan</summary>
          <form action={buatKegiatanAction} className="mt-4 space-y-3">
            <div><label className="label" htmlFor="judul">Nama kegiatan</label><input id="judul" name="judul" required className="input" placeholder="Mis. Mewarnai bersama, Lomba 17-an" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="jenis">Jenis</label>
                <select id="jenis" name="jenis" className="input"><option value="harian">Kegiatan harian</option><option value="acara">Acara</option></select></div>
              <div><label className="label" htmlFor="jam">Jam (opsional)</label><input id="jam" name="jam" type="time" className="input" /></div>
            </div>
            <div><label className="label" htmlFor="tanggal">Tanggal</label><InputTanggal id="tanggal" name="tanggal" defaultValue={hari} required /></div>
            <div><label className="label" htmlFor="kelasId">Untuk</label>
              <select id="kelasId" name="kelasId" className="input">
                {u.role === "admin" && <option value="0">Semua sesi</option>}
                {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select></div>
            <div><label className="label" htmlFor="deskripsi">Keterangan (opsional)</label><textarea id="deskripsi" name="deskripsi" rows={3} className="input" placeholder="Perlengkapan yang dibawa, tempat, dll." /></div>
            <Kirim className="btn w-full">Simpan kegiatan</Kirim>
          </form>
        </details>
      )}

      {semua.length === 0 && (
        <div className="card p-6 text-center">
          <Ikon3D n="palet" size={64} className="mx-auto" />
          <p className="mt-2 font-black">Belum ada kegiatan</p>
          <p className="text-sm font-semibold text-muted">{staf ? "Tambahkan kegiatan harian atau acara agar orang tua tahu." : "Kegiatan harian dan acara bimbel akan tampil di sini."}</p>
        </div>
      )}

      {kelompok.filter((g) => g.isi.length).map((g) => (
        <section key={g.judul} className="space-y-2">
          <h2 className="font-black">{g.judul}</h2>
          {g.isi.map((k) => (
            <article key={k.id} className="card space-y-2 p-4">
              <div className="flex items-start gap-3">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${k.jenis === "acara" ? "bg-pink-soft" : "bg-sun-soft"}`}>
                  <Ikon3D n={k.jenis === "acara" ? "pesta" : "palet"} size={32} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-black leading-tight">{k.judul}</div>
                  <div className="text-sm font-bold text-muted">{tgl(k.tanggal)}{k.jam ? `, ${k.jam}` : ""} · {k.kelas ?? "Semua sesi"}</div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-black ${k.jenis === "acara" ? "bg-pink-soft text-pink" : "bg-sun-soft text-[#8a5a00]"}`}>{k.jenis === "acara" ? "Acara" : "Harian"}</span>
              </div>
              {k.deskripsi && <p className="whitespace-pre-line font-semibold">{k.deskripsi}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {k.jumlahFoto || staf ? <Link href={`/galeri?kegiatan=${k.id}`} className="btn btn-sm btn-soft">{k.jumlahFoto ? `Lihat ${k.jumlahFoto} foto` : "Tambah foto"}</Link> : <span className="text-sm font-semibold text-muted">Belum ada foto</span>}
              </div>
              {staf && (u.role === "admin" || k.pembuatId === u.id) && (
                <details>
                  <summary className="cursor-pointer text-sm font-black text-primary after:hidden">Ubah / hapus</summary>
                  <form action={ubahKegiatanAction} className="mt-2 space-y-2 rounded-2xl bg-bg p-3">
                    <input type="hidden" name="id" value={k.id} />
                    <input name="judul" defaultValue={k.judul} required aria-label="Nama kegiatan" className="input" />
                    <div className="grid grid-cols-2 gap-2">
                      <InputTanggal id={`tgl-${k.id}`} name="tanggal" defaultValue={k.tanggal} required />
                      <input name="jam" type="time" defaultValue={k.jam ?? ""} aria-label="Jam" className="input" />
                    </div>
                    <textarea name="deskripsi" defaultValue={k.deskripsi ?? ""} rows={2} placeholder="Keterangan" aria-label="Keterangan" className="input" />
                    <div className="flex gap-2">
                      <Kirim className="btn btn-sm flex-1">Simpan</Kirim>
                      <Kirim formAction={hapusKegiatanAction} formNoValidate konfirmasi={`Hapus kegiatan "${k.judul}"? Fotonya tetap ada di galeri.`} className="btn btn-sm btn-warn">Hapus</Kirim>
                    </div>
                  </form>
                </details>
              )}
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
