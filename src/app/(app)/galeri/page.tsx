import Link from "next/link";
import { hapusFotoAction, ubahFotoAction, unggahFotoAction } from "@/app/actions";
import { getDb } from "@/db";
import { listFoto, listKegiatan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, tglIndo } from "@/components/ui";
import { Kirim } from "@/components/kirim";
import { PilihFile } from "@/components/pilih-file";
import { Ikon3D } from "@/components/ikon3d";
import { UnggahVideo } from "@/components/unggah-video";
import { blobAktif } from "@/lib/storage";

type SP = Promise<{ err?: string; msg?: string; kegiatan?: string; foto?: string }>;

export default async function Galeri({ searchParams }: { searchParams: SP }) {
  const u = await requireUser();
  const sp = await searchParams;
  const db = getDb();
  const kegiatanId = Number(sp.kegiatan) || null;
  const [foto, kegiatan] = await Promise.all([listFoto(db, u, kegiatanId), listKegiatan(db, u)]);
  const kg = kegiatan.find((k) => k.id === kegiatanId);
  const dipilih = foto.find((f) => f.id === Number(sp.foto));
  const staf = u.role !== "ortu";
  const dasar = kegiatanId ? `/galeri?kegiatan=${kegiatanId}` : "/galeri";

  return (
    <>
      <Title back={kegiatanId ? "/activity" : u.role === "ortu" ? "/beranda" : "/profil"} ikon="kamera">{kg ? kg.judul : "Galeri kegiatan"}</Title>
      <Flash err={sp.err} msg={sp.msg} />

      {staf && (
        <details className="card p-5" open={!!kegiatanId && foto.length === 0}>
          <summary className="cursor-pointer text-lg font-black">Unggah foto / video</summary>
          <form action={unggahFotoAction} className="mt-4 space-y-3">
            <div><label className="label" htmlFor="kegiatanId">Kegiatan</label>
              <select id="kegiatanId" name="kegiatanId" defaultValue={kegiatanId ?? 0} className="input">
                <option value={0}>Tanpa kegiatan</option>
                {kegiatan.map((k) => <option key={k.id} value={k.id}>{k.judul} ({k.tanggal})</option>)}
              </select></div>
            <PilihFile name="foto" accept="image/*" label="Pilih foto kegiatan" ikon="kamera" banyak maks={8} />
            <div><label className="label" htmlFor="keterangan">Keterangan (opsional)</label><input id="keterangan" name="keterangan" className="input" /></div>
            <Kirim className="btn w-full">Unggah</Kirim>
            <p className="text-sm font-semibold text-muted">Foto dilihat oleh semua orang tua yang sudah masuk aplikasi. Pastikan orang tua setuju anaknya difoto.</p>
          </form>
          <UnggahVideo kegiatan={kegiatan.map((k) => ({ id: k.id, judul: k.judul, tanggal: k.tanggal }))} kegiatanIdAwal={kegiatanId ?? 0} blob={blobAktif()} cabangId={u.cabangId} />
        </details>
      )}

      {kegiatanId && <Link href="/galeri" className="text-sm font-black text-primary underline">Lihat semua foto</Link>}

      {dipilih && (
        <figure className="card overflow-hidden">
          {dipilih.jenis === "video" ? (
            <video src={`/api/foto/${dipilih.id}`} controls playsInline preload="metadata" className="w-full bg-black" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/foto/${dipilih.id}`} alt={dipilih.keterangan ?? "Foto kegiatan"} className="w-full" />
          )}
          <figcaption className="flex items-start justify-between gap-2 p-4">
            <span>
              <span className="block font-black">{dipilih.keterangan ?? dipilih.kegiatan ?? (dipilih.jenis === "video" ? "Video kegiatan" : "Foto kegiatan")}</span>
              <span className="text-sm font-bold text-muted">{dipilih.pembuat} · {tglIndo(dipilih.createdAt)}</span>
            </span>
            <span className="flex shrink-0 gap-2">
              <Link href={dasar} className="btn btn-sm btn-soft">Tutup</Link>
              {staf && (u.role === "admin" || dipilih.pembuatId === u.id) && (
                <form action={hapusFotoAction}><input type="hidden" name="id" value={dipilih.id} /><Kirim konfirmasi="Hapus foto / video ini?" className="btn btn-sm btn-warn">Hapus</Kirim></form>
              )}
            </span>
          </figcaption>
          {staf && (u.role === "admin" || dipilih.pembuatId === u.id) && (
            <form key={dipilih.id} action={ubahFotoAction} className="flex gap-2 px-4 pb-4">
              <input type="hidden" name="id" value={dipilih.id} />
              <input name="keterangan" defaultValue={dipilih.keterangan ?? ""} placeholder="Tulis keterangan" aria-label="Keterangan" className="input min-w-0 flex-1" />
              <Kirim className="btn btn-soft !px-4">Simpan</Kirim>
            </form>
          )}
        </figure>
      )}

      {foto.length === 0 ? (
        <div className="card p-6 text-center">
          <Ikon3D n="kamera" size={64} className="mx-auto" />
          <p className="mt-2 font-black">Belum ada foto atau video</p>
          <p className="text-sm font-semibold text-muted">{staf ? "Unggah foto kegiatan agar orang tua bisa melihat keseruan di bimbel." : "Foto kegiatan dari guru akan tampil di sini."}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-[1.6rem]">
          {foto.map((f) => (
            <li key={f.id}>
              <Link href={`${dasar}${dasar.includes("?") ? "&" : "?"}foto=${f.id}`} className="relative block aspect-square bg-line" aria-label={f.keterangan ?? (f.jenis === "video" ? "Putar video" : "Buka foto")}>
                {f.jenis === "video" ? (
                  <>
                    <video src={`/api/foto/${f.id}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-black/55 pl-1 text-xl text-white" aria-hidden>&#9654;</span></span>
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/foto/${f.id}`} alt="" loading="lazy" className="h-full w-full object-cover" />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
