import Link from "next/link";
import { getDb } from "@/db";
import { dasbor, listKelas } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

export default async function Admin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [d, kelas] = await Promise.all([dasbor(db, u), listKelas(db, u)]);
  const kartu = [
    { t: "Bukti bayar menunggu", n: d.buktiMenunggu, href: "/admin/verifikasi" },
    { t: "Izin/sakit menunggu", n: d.izinMenunggu, href: "/persetujuan" },
    { t: "Tagihan lewat jatuh tempo", n: d.tunggakan, href: "/admin/tagihan" },
    { t: "Murid aktif", n: d.jumlahMurid, href: "/admin/murid" },
  ];
  return (
    <>
      <Title>Dasbor</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <div className="grid grid-cols-2 gap-3">
        {kartu.map((k) => (
          <Link key={k.t} href={k.href} className="card p-4 text-center">
            <div className="text-3xl font-extrabold text-primary">{k.n}</div><div className="text-sm font-bold">{k.t}</div>
          </Link>
        ))}
      </div>
      <Link href="/admin/kelas" className="btn w-full">Kelola kelas, level, modul & jadwal</Link>
      <h2 className="font-black">Kelas</h2>
      <ul className="space-y-2">
        {kelas.length === 0 && <li className="card p-4 font-semibold text-muted">Belum ada kelas. Buat lewat tombol di atas atau impor Excel.</li>}
        {kelas.map((k) => <li key={k.id}><Link href={`/tutor/kelas/${k.id}`} className="card block p-4 font-extrabold">{k.nama}</Link></li>)}
      </ul>
    </>
  );
}
