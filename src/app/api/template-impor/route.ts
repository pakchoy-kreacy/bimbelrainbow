import { getUser } from "@/lib/session";
import { templateExcel } from "@/lib/excel";

export async function GET() {
  const u = await getUser();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const buf = await templateExcel();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="template-murid-rainbow-kids.xlsx"',
    },
  });
}
