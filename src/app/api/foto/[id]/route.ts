import { getDb } from "@/db";
import { fileFoto } from "@/lib/data";
import { getUser } from "@/lib/session";
import { bacaFile } from "@/lib/storage";

/** Foto galeri: hanya untuk pengguna yang sudah masuk di cabang yang sama. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const key = await fileFoto(getDb(), u, Number(id));
  const f = key ? await bacaFile(key) : null;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, { headers: { "Content-Type": f.contentType ?? "image/jpeg", "Cache-Control": "private, max-age=86400" } });
}
