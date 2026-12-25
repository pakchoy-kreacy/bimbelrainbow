import Link from "next/link";
import { getDb } from "@/db";
import { jadwalMurid, listMurid } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Kosong, HARI, Pilih, Title, type SP } from "@/components/ui";

export default async function Jadwal({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const jadwal = aktif ? await jadwalMurid(db, u, aktif.id) : [];
  return (
    <>
      <Title back="/beranda" ikon="kalender">Jadwal belajar</Title>
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/jadwal" />
      {aktif && <p className="font-bold">{aktif.nama}</p>}
      {jadwal.length === 0 && <Kosong ikon="kalender" judul="Belum ada jadwal">Jadwal muncul setelah admin memasukkan anak ke sesi.</Kosong>}
      <ul className="space-y-3">
        {jadwal.map((j, i) => (
          <li key={i} className="card flex items-center gap-4 p-4">
            <div className="w-20 rounded-2xl bg-primary-soft py-2 text-center font-extrabold text-primary">{HARI[j.hari]}</div>
            <div><div className="font-bold">{j.jamMulai} - {j.jamSelesai}</div><div className="text-sm text-muted">{j.kelas} · {j.tutor}</div></div>
          </li>
        ))}
      </ul>
      {aktif && <Link href={`/izin?anak=${aktif.id}`} className="btn btn-soft w-full">Ajukan izin / sakit</Link>}
    </>
  );
}
