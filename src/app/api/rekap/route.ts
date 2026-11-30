import { getDb } from "@/db";
import { AccessError, RuleError, rekap } from "@/lib/data";
import { rekapExcel } from "@/lib/excel";
import { getUser } from "@/lib/session";

export async function GET(req: Request) {
  const u = await getUser();
  if (!u || (u.role !== "tutor" && u.role !== "admin")) return new Response("Forbidden", { status: 403 });
  const q = new URL(req.url).searchParams;
  const bulan = q.get("bulan") ?? "";
  const kelasId = Number(q.get("kelas")) || null;
  try {
    const r = await rekap(getDb(), u, { bulan, kelasId });
    const buf = await rekapExcel(bulan, r.baris, u.role === "admin");
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="rekap-${bulan}.xlsx"`,
      },
    });
  } catch (e) {
    if (e instanceof AccessError || e instanceof RuleError) return new Response(e.message, { status: 400 });
    throw e;
  }
}
