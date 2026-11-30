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
