import Link from "next/link";
import { Kirim } from "@/components/kirim";
import { keluarAction } from "@/app/actions";
import { getDb } from "@/db";
import { listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Title } from "@/components/ui";

const ROLE = { ortu: "Orang tua", tutor: "Tutor", admin: "Admin cabang" } as const;

export default async function Profil() {
  const u = await requireUser();
  const anak = u.role === "ortu" ? await listMurid(getDb(), u) : [];
  return (
    <>
      <Title ikon="orang">Profil</Title>
      <div className="card p-5"><div className="text-xl font-extrabold">{u.nama}</div><div className="text-muted">{ROLE[u.role]}</div></div>
      {anak.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-2 font-extrabold">Anak saya</h2>
          <ul className="space-y-2">{anak.map((a) => <li key={a.id}><Link href={`/anak/${a.id}`} className="font-bold text-primary underline">{a.nama}</Link></li>)}</ul>
        </div>
      )}
      {u.role === "admin" && (
        <div className="grid gap-2">
          <Link href="/admin/akun" className="btn btn-soft">Akun & PIN</Link>
          <Link href="/admin/verifikasi" className="btn btn-soft">Verifikasi pembayaran</Link>
          <Link href="/persetujuan" className="btn btn-soft">Pengajuan izin/sakit</Link>
          <Link href="/pengumuman" className="btn btn-soft">Pengumuman</Link>
        </div>
      )}
      <Link href="/ganti-pin" className="btn btn-soft w-full">Ganti PIN</Link>
      <form action={keluarAction}><Kirim className="btn btn-warn w-full">Keluar</Kirim></form>
    </>
  );
}
