import writeXlsxFile from "write-excel-file/node";
import { getDb } from "@/db";
import { rekapBiodata } from "@/lib/data";
import { getUser } from "@/lib/session";

/** Rekap biodata semua murid aktif sebagai Excel (admin). */
export async function GET() {
  const u = await getUser();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const rows = await rekapBiodata(getDb(), u);
  const judul = ["Nama panggilan", "Sesi", "Nama lengkap", "Tempat lahir", "Tanggal lahir", "L/P", "Agama", "Anak ke", "No akta",
    "Nama ayah", "Pekerjaan ayah", "HP ayah", "Nama ibu", "Pekerjaan ibu", "HP ibu", "Alamat", "Sekolah", "Status"];
  const v = (x: unknown) => ({ value: x === null || x === undefined ? "" : String(x) });
  const buf = await writeXlsxFile([
    judul.map((j) => ({ value: j, fontWeight: "bold" as const, backgroundColor: "#FFF2C7" })),
    ...rows.map((r) => [v(r.panggilan), v(r.sesi), v(r.b?.namaLengkap), v(r.b?.tempatLahir), v(r.b?.tglLahir), v(r.b?.jenisKelamin),
      v(r.b?.agama), v(r.b?.anakKe), v(r.b?.noAkta), v(r.b?.namaAyah), v(r.b?.pekerjaanAyah), v(r.b?.hpAyah), v(r.b?.namaIbu),
      v(r.b?.pekerjaanIbu), v(r.b?.hpIbu), v(r.b?.alamat), v(r.b?.sekolah), v(r.b ? "Lengkap" : "Belum diisi")]),
  ], { columns: judul.map(() => ({ width: 18 })), sheet: "Biodata" }).toBuffer();
  return new Response(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="rekap-biodata-murid.xlsx"',
  } });
}
