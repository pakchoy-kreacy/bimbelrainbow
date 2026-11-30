import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

/**
 * Penyimpanan bukti bayar. Produksi (Vercel): Vercel Blob privat bila BLOB_READ_WRITE_TOKEN ada.
 * Lokal: folder ./storage/bukti. Akses baca selalu lewat route /api/bukti yang memeriksa hak akses.
 */
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL = path.join(process.cwd(), "storage", "bukti");
const key = (nama: string) => `bukti/${nama}`;

export async function simpanBukti(nama: string, data: Buffer, contentType: string) {
  if (useBlob()) {
    await put(key(nama), data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false });
    return;
  }
  await mkdir(LOCAL, { recursive: true });
  await writeFile(path.join(LOCAL, nama), data);
}

export async function bacaBukti(nama: string): Promise<{ body: BodyInit; contentType?: string } | null> {
  if (useBlob()) {
    const r = await get(key(nama), { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return { body: r.stream as unknown as BodyInit, contentType: r.blob.contentType };
  }
  try {
    return { body: new Uint8Array(await readFile(path.join(LOCAL, nama))) };
  } catch {
    return null;
  }
}

/** Berkas umum (mis. gambar QRIS) dengan kunci "folder/nama.ext". */
export async function simpanFile(kunci: string, data: Buffer, contentType: string) {
  if (useBlob()) {
    await put(kunci, data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const p = path.join(process.cwd(), "storage", kunci);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}

export async function bacaFile(kunci: string): Promise<{ body: BodyInit; contentType?: string } | null> {
  if (useBlob()) {
    const r = await get(kunci, { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return { body: r.stream as unknown as BodyInit, contentType: r.blob.contentType };
  }
  try {
    return { body: new Uint8Array(await readFile(path.join(process.cwd(), "storage", kunci))) };
  } catch {
    return null;
  }
}

export async function hapusFile(kunci: string) {
  try {
    if (useBlob()) await del(kunci);
    else await rm(path.join(process.cwd(), "storage", kunci), { force: true });
  } catch {
    // File yang sudah tidak ada tidak perlu dilaporkan.
  }
}

export const blobAktif = () => useBlob();

/**
 * Baca berkas dengan dukungan Range (dibutuhkan pemutar video, terutama iPhone).
 * Mengembalikan status 206 bila sebagian diminta.
 */
export async function bacaFileRange(kunci: string, range: string | null): Promise<Response | null> {
  if (useBlob()) {
    const r = await get(kunci, { access: "private", ...(range ? { headers: { range } } : {}) });
    if (!r || !r.stream) return null;
    const h = new Headers({ "Content-Type": r.blob.contentType ?? "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400" });
    for (const k of ["content-range", "content-length"]) { const v = r.headers.get(k); if (v) h.set(k, v); }
    return new Response(r.stream as unknown as BodyInit, { status: r.headers.get("content-range") ? 206 : 200, headers: h });
  }
  try {
    const p = path.join(process.cwd(), "storage", kunci);
    const data = await readFile(p);
    const tipe = kunci.endsWith(".mp4") ? "video/mp4" : kunci.endsWith(".mov") ? "video/quicktime" : kunci.endsWith(".webm") ? "video/webm"
      : kunci.endsWith(".png") ? "image/png" : kunci.endsWith(".webp") ? "image/webp" : "image/jpeg";
    const m = range?.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      const awal = m[1] ? Number(m[1]) : Math.max(0, data.length - Number(m[2]));
      const akhir = m[1] && m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
      return new Response(new Uint8Array(data.subarray(awal, akhir + 1)), { status: 206, headers: {
        "Content-Type": tipe, "Accept-Ranges": "bytes", "Content-Range": `bytes ${awal}-${akhir}/${data.length}`, "Content-Length": String(akhir - awal + 1),
      } });
    }
    return new Response(new Uint8Array(data), { headers: { "Content-Type": tipe, "Accept-Ranges": "bytes", "Content-Length": String(data.length), "Cache-Control": "private, max-age=86400" } });
  } catch {
    return null;
  }
}
