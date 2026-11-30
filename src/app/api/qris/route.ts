import { getDb } from "@/db";
import { infoCabang } from "@/lib/data";
import { getUser } from "@/lib/session";
import { bacaFile } from "@/lib/storage";

/** Gambar QRIS bimbel untuk pengguna yang sudah masuk. */
export async function GET() {
  const u = await getUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const c = await infoCabang(getDb(), u);
  const f = c?.qrisUrl ? await bacaFile(c.qrisUrl) : null;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, { headers: { "Content-Type": f.contentType ?? "image/png", "Cache-Control": "private, max-age=300" } });
}
