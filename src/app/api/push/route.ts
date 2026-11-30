import { getDb } from "@/db";
import { hapusLangganan, simpanLangganan } from "@/lib/push";
import { getUser } from "@/lib/session";

/** Simpan / hapus langganan notifikasi HP untuk pengguna yang sedang masuk. */
export async function POST(req: Request) {
  const u = await getUser();
  if (!u || u.intip) return new Response("Unauthorized", { status: 401 });
  const b = await req.json().catch(() => null) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!b?.endpoint || !b.keys?.p256dh || !b.keys?.auth || !/^https:\/\//.test(b.endpoint)) return new Response("Bad request", { status: 400 });
  await simpanLangganan(getDb(), u.id, { endpoint: b.endpoint, keys: { p256dh: b.keys.p256dh, auth: b.keys.auth } });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await getUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const b = await req.json().catch(() => null) as { endpoint?: string } | null;
  if (b?.endpoint) await hapusLangganan(getDb(), b.endpoint);
  return Response.json({ ok: true });
}
