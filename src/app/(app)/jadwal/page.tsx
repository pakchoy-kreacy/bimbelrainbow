import Link from "next/link";
import { getDb } from "@/db";
import { jadwalMurid, listMurid, sesiMurid } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Kosong, HARI, Pilih, Title, type SP } from "@/components/ui";

export default async function Jadwal({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const [{ khusus, jadwal }, sesi] = aktif ? await Promise.all([jadwalMurid(db, u, aktif.id), sesiMurid(db, u, aktif.id)]) : [{ khusus: false, jadwal: [] }, []];
  const tanpaJadwal = khusus ? [] : sesi.filter((s) => !s.adaJadwal);
  return (
    <>
      <Title back="/beranda" ikon="kalender">Jadwal belajar</Title>
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/jadwal" />
      {aktif && <p className="font-bold">{aktif.nama}</p>}
      {aktif && sesi.length === 0 && !khusus && <Kosong ikon="kalender" judul="Belum masuk sesi">Hubungi admin bimbel agar anak dimasukkan ke sesi.</Kosong>}
      <ul className="space-y-3">
        {jadwal.map((j, i) => (
          <li key={i} className="card flex items-center gap-4 p-4">
            <div className="w-20 rounded-2xl bg-primary-soft py-2 text-center font-extrabold text-primary">{HARI[j.hari]}</div>
            <div><div className="font-bold">{j.jamMulai} - {j.jamSelesai}</div><div className="text-sm text-muted">{[j.kelas, j.tutor].filter(Boolean).join(" · ")}</div></div>
          </li>
        ))}
        {tanpaJadwal.map((s) => (
          <li key={`s${s.id}`} className="card p-4">
            <div className="font-bold">{s.nama}</div>
            <div className="text-sm text-muted">{s.tutor} · Hari dan jam belum diisi admin</div>
          </li>
        ))}
      </ul>
      {aktif && <Link href={`/izin?anak=${aktif.id}`} className="btn btn-soft w-full">Ajukan izin / sakit</Link>}
    </>
  );
}
