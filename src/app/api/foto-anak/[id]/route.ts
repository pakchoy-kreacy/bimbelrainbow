import { getDb } from "@/db";
import { getMurid } from "@/lib/data";
import { getUser } from "@/lib/session";
import { bacaFile } from "@/lib/storage";

/** Foto profil anak: hanya untuk orang tuanya, guru sesinya, dan admin. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const m = await getMurid(getDb(), u, Number(id)).catch(() => null);
  const f = m?.fotoFile ? await bacaFile(m.fotoFile) : null;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, { headers: { "content-type": f.contentType ?? "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
}
