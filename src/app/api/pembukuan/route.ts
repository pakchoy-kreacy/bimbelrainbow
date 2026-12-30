import writeXlsxFile from "write-excel-file/node";
import { periodeIndo } from "@/components/ui";
import { getDb } from "@/db";
import { pembukuan } from "@/lib/data";
import { getUser } from "@/lib/session";

/** Pembukuan satu bulan sebagai Excel (admin). */
export async function GET(req: Request) {
  const u = await getUser();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const bulan = new URL(req.url).searchParams.get("bulan") ?? "";
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(bulan)) return new Response("Bulan tidak valid", { status: 400 });
  const p = await pembukuan(getDb(), u, bulan);
  const baris = [
    ...p.spp.map((b) => ({ tanggal: b.tanggal, kategori: "SPP", ket: `${b.murid}, ${periodeIndo(b.periode)}`, masuk: b.jumlah, keluar: 0 })),
    ...p.catatan.map((c) => ({ tanggal: c.tanggal, kategori: c.kategori, ket: c.keterangan ?? "", masuk: c.jenis === "masuk" ? c.jumlah : 0, keluar: c.jenis === "keluar" ? c.jumlah : 0 })),
  ].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const tebal = { fontWeight: "bold" as const };
  const uang = (n: number) => ({ value: n, format: "#,##0" });
  const buf = await writeXlsxFile([
    ["Tanggal", "Jenis", "Keterangan", "Uang masuk", "Uang keluar"].map((value) => ({ value, ...tebal, backgroundColor: "#FFF2C7" })),
    ...baris.map((b) => [{ value: b.tanggal }, { value: b.kategori }, { value: b.ket }, b.masuk ? uang(b.masuk) : null, b.keluar ? uang(b.keluar) : null]),
    [{ value: "Total", ...tebal }, null, null, { ...uang(p.masuk), ...tebal }, { ...uang(p.keluar), ...tebal }],
    [{ value: "Sisa", ...tebal }, null, null, { ...uang(p.sisa), ...tebal }, null],
  ], { columns: [14, 24, 34, 16, 16].map((width) => ({ width })), sheet: "Pembukuan" }).toBuffer();
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="pembukuan-${bulan}.xlsx"`,
  } });
}
