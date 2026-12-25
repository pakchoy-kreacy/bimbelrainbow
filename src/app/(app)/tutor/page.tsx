import Link from "next/link";
import { getDb } from "@/db";
import { listKelas, muridDiKelas } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Kosong, Flash, Title, type SP } from "@/components/ui";

export default async function Tutor({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("tutor");
  const sp = await searchParams;
  const db = getDb();
  const kelas = await listKelas(db, u);
  const jumlah = await Promise.all(kelas.map(async (k) => (await muridDiKelas(db, u, k.id)).length));
  return (
    <>
      <Title ikon="sekolah">Sesi saya</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {kelas.length === 0 && <Kosong ikon="sekolah" judul="Belum ada sesi">Minta admin memasangkan Anda ke sesi.</Kosong>}
      <ul className="space-y-3">
        {kelas.map((k, i) => (
          <li key={k.id}>
            <Link href={`/tutor/kelas/${k.id}`} className="card flex items-center justify-between p-4">
              <div><div className="font-extrabold">{k.nama}</div><div className="text-sm text-muted">{jumlah[i]} murid</div></div>
              <span className="btn !min-h-10">Buka</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
