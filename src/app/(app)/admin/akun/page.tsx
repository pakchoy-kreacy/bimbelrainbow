import { buatAkunAction, resetAkunAction } from "@/app/actions";
import { getDb } from "@/db";
import { listAkun } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

export default async function Akun({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const akun = await listAkun(getDb(), u);
  return (
    <>
      <Title back="/admin">Akun & kode aktivasi</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <form action={buatAkunAction} className="card space-y-3 p-5">
        <h2 className="font-extrabold">Buat akun baru</h2>
        <div><label className="label" htmlFor="role">Peran</label><select id="role" name="role" className="input"><option value="ortu">Orang tua</option><option value="tutor">Tutor</option></select></div>
        <div><label className="label" htmlFor="nama">Nama</label><input id="nama" name="nama" required className="input" /></div>
        <div><label className="label" htmlFor="hp">Nomor HP</label><input id="hp" name="hp" type="tel" required className="input" /></div>
        <div><label className="label" htmlFor="whatsapp">WhatsApp (tutor, bila beda)</label><input id="whatsapp" name="whatsapp" type="tel" className="input" /></div>
        <button className="btn w-full">Buat & tampilkan kode</button>
      </form>
      <ul className="space-y-2">
        {akun.map((a) => (
          <li key={a.id} className="card flex items-center justify-between gap-2 p-4">
            <div><div className="font-bold">{a.nama}</div><div className="text-sm text-muted">{a.role} · {a.hp} · {a.sudahAktivasi ? "aktif" : "belum aktivasi"}</div></div>
            <form action={resetAkunAction}><input type="hidden" name="id" value={a.id} /><button className="btn btn-soft !min-h-10 !px-3 text-sm">Reset PIN</button></form>
          </li>
        ))}
      </ul>
    </>
  );
}
