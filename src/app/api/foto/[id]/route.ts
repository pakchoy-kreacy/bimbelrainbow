import { getDb } from "@/db";
import { fileFoto } from "@/lib/data";
import { getUser } from "@/lib/session";
import { bacaFileRange } from "@/lib/storage";

/** Foto & video galeri: hanya untuk pengguna yang sudah masuk di cabang yang sama. Mendukung Range untuk video. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const f = await fileFoto(getDb(), u, Number(id));
  const res = f ? await bacaFileRange(f.key, req.headers.get("range")) : null;
  return res ?? new Response("Not found", { status: 404 });
}
