import { getDb } from "@/db";
import { bolehLihatBukti } from "@/lib/data";
import { getUser } from "@/lib/session";
import { bacaBukti } from "@/lib/storage";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file)) return new Response("Not found", { status: 404 });
  if (!(await bolehLihatBukti(getDb(), user, file))) return new Response("Forbidden", { status: 403 });
  const f = await bacaBukti(file);
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(f.body, {
    headers: { "Content-Type": f.contentType ?? MIME[file.split(".")[1]], "Cache-Control": "private, no-store" },
  });
}
