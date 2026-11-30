"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { simpanVideoAction, unggahVideoLokalAction } from "@/app/actions";
import { Ikon3D } from "./ikon3d";
import { Kirim } from "./kirim";

const MAKS_MB = 60;

/** Unggah video galeri. Dengan Vercel Blob: langsung dari HP (sampai 60 MB) dengan progres. Tanpa Blob: lewat server (kecil). */
export function UnggahVideo({ kegiatan, kegiatanIdAwal, blob, cabangId }: { kegiatan: { id: number; judul: string; tanggal: string }[]; kegiatanIdAwal: number; blob: boolean; cabangId: number }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nama, setNama] = useState("");
  const [persen, setPersen] = useState<number | null>(null);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  const kirimBlob = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fileRef.current?.files?.[0];
    if (!file) return setPesan({ ok: false, teks: "Pilih video dulu." });
    if (file.size > MAKS_MB * 1024 * 1024) return setPesan({ ok: false, teks: `Video maksimal ${MAKS_MB} MB. Potong videonya dulu.` });
    setPesan(null); setPersen(0);
    try {
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
      const hasil = await upload(`galeri/cabang-${cabangId}/video.${ext}`, file, {
        access: "private", handleUploadUrl: "/api/galeri/unggah", contentType: file.type || "video/mp4", multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: (p) => setPersen(Math.round(p.percentage)),
      });
      const r = await simpanVideoAction({ pathname: hasil.pathname, kegiatanId: Number(fd.get("kegiatanId")), keterangan: String(fd.get("keterangan") ?? "") });
      if ("error" in r) setPesan({ ok: false, teks: r.error! });
      else { setPesan({ ok: true, teks: "Video diunggah." }); setNama(""); form.reset(); router.refresh(); }
    } catch {
      setPesan({ ok: false, teks: "Unggah gagal. Periksa sinyal lalu coba lagi." });
    } finally {
      setPersen(null);
    }
  };

  return (
    <form action={blob ? undefined : unggahVideoLokalAction} onSubmit={blob ? kirimBlob : undefined} className="mt-4 space-y-3 border-t-2 border-dashed border-line pt-4">
      <p className="font-black">Unggah video</p>
      <div><label className="label text-sm" htmlFor="kegiatanVideo">Kegiatan</label>
        <select id="kegiatanVideo" name="kegiatanId" defaultValue={kegiatanIdAwal} className="input">
          <option value={0}>Tanpa kegiatan</option>
          {kegiatan.map((k) => <option key={k.id} value={k.id}>{k.judul} ({k.tanggal})</option>)}
        </select></div>
      <label className="flex cursor-pointer items-center gap-3 rounded-[1.1rem] border-2 border-dashed border-primary/40 bg-primary-soft/50 p-3">
        <Ikon3D n="kamera" size={36} />
        <span className="min-w-0 flex-1">
          <span className="block font-black text-primary">{nama ? "Ganti video" : "Pilih video"}</span>
          <span className="block truncate text-sm font-semibold text-muted">{nama || `MP4/MOV, maks. ${blob ? MAKS_MB : 3.8} MB (video pendek ±1 menit)`}</span>
        </span>
        <input ref={fileRef} type="file" name="video" accept="video/*" required className="sr-only" onChange={(e) => setNama(e.target.files?.[0]?.name ?? "")} />
      </label>
      <div><label className="label text-sm" htmlFor="ketVideo">Keterangan (opsional)</label><input id="ketVideo" name="keterangan" className="input" /></div>
      {persen !== null && (
        <div role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100} className="h-4 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(persen, 3)}%` }} />
        </div>
      )}
      {pesan && <p role="status" className={`rounded-2xl px-4 py-3 font-bold ${pesan.ok ? "bg-mint-soft text-mint" : "bg-[#ffe4e4] text-[#b42318]"}`}>{pesan.teks}</p>}
      {blob ? (
        <button className="btn w-full" disabled={persen !== null}>{persen !== null ? `Mengunggah ${persen}%` : "Unggah video"}</button>
      ) : (
        <Kirim className="btn w-full">Unggah video</Kirim>
      )}
    </form>
  );
}
