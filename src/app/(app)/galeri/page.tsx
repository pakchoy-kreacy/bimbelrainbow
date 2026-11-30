import Link from "next/link";
import { hapusFotoAction, unggahFotoAction } from "@/app/actions";
import { getDb } from "@/db";
import { listFoto, listKegiatan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, tglIndo } from "@/components/ui";
import { Kirim } from "@/components/kirim";
import { PilihFile } from "@/components/pilih-file";
import { Ikon3D } from "@/components/ikon3d";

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
          <summary className="cursor-pointer text-lg font-black">Unggah foto</summary>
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
        </details>
      )}

      {kegiatanId && <Link href="/galeri" className="text-sm font-black text-primary underline">Lihat semua foto</Link>}

      {dipilih && (
        <figure className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/foto/${dipilih.id}`} alt={dipilih.keterangan ?? "Foto kegiatan"} className="w-full" />
          <figcaption className="flex items-start justify-between gap-2 p-4">
            <span>
              <span className="block font-black">{dipilih.keterangan ?? dipilih.kegiatan ?? "Foto kegiatan"}</span>
              <span className="text-sm font-bold text-muted">{dipilih.pembuat} · {tglIndo(dipilih.createdAt)}</span>
            </span>
            <span className="flex shrink-0 gap-2">
              <Link href={dasar} className="btn btn-sm btn-soft">Tutup</Link>
              {staf && (u.role === "admin" || dipilih.pembuatId === u.id) && (
                <form action={hapusFotoAction}><input type="hidden" name="id" value={dipilih.id} /><Kirim className="btn btn-sm btn-warn">Hapus</Kirim></form>
              )}
            </span>
          </figcaption>
        </figure>
      )}

      {foto.length === 0 ? (
        <div className="card p-6 text-center">
          <Ikon3D n="kamera" size={64} className="mx-auto" />
          <p className="mt-2 font-black">Belum ada foto</p>
          <p className="text-sm font-semibold text-muted">{staf ? "Unggah foto kegiatan agar orang tua bisa melihat keseruan di bimbel." : "Foto kegiatan dari guru akan tampil di sini."}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-[1.6rem]">
          {foto.map((f) => (
            <li key={f.id}>
              <Link href={`${dasar}${dasar.includes("?") ? "&" : "?"}foto=${f.id}`} className="block aspect-square bg-line" aria-label={f.keterangan ?? "Buka foto"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/foto/${f.id}`} alt="" loading="lazy" className="h-full w-full object-cover" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
