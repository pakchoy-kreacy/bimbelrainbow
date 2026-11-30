import { aturPinAction, buatAkunAction } from "@/app/actions";
import { getDb } from "@/db";
import { listAkun } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

const PERAN = { ortu: "Orang tua", tutor: "Guru", admin: "Admin" } as const;

export default async function Akun({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const akun = await listAkun(getDb(), u);
  return (
    <>
      <Title back="/admin">Akun & PIN</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <div className="rounded-2xl bg-primary-soft p-4 text-sm font-semibold text-primary">
        Orang tua masuk dengan <b>nama anak</b> + PIN. Guru dan admin masuk dengan <b>nama</b> + PIN.
        Akun baru memakai PIN <b>123456</b> dan PIN cadangan <b>67890</b>, lalu wajib ganti PIN saat pertama masuk.
      </div>
      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah akun guru / admin / orang tua</summary>
        <form action={buatAkunAction} className="mt-4 space-y-3">
          <div><label className="label" htmlFor="role">Peran</label>
            <select id="role" name="role" className="input"><option value="tutor">Guru</option><option value="ortu">Orang tua</option><option value="admin">Admin</option></select></div>
          <div><label className="label" htmlFor="nama">Nama (dipakai guru/admin untuk masuk)</label><input id="nama" name="nama" required className="input" /></div>
          <div><label className="label" htmlFor="hp">No HP (opsional)</label><input id="hp" name="hp" type="tel" inputMode="tel" className="input" /></div>
          <div><label className="label" htmlFor="whatsapp">WhatsApp guru (untuk tombol chat orang tua)</label><input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" className="input" /></div>
          <button className="btn w-full">Buat akun</button>
        </form>
      </details>
      <ul className="space-y-3">
        {akun.map((a) => (
          <li key={a.id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-extrabold">{a.nama}</div>
                <div className="text-sm font-semibold text-muted">
                  {PERAN[a.role]}{a.anak ? ` · anak: ${a.anak}` : ""}{a.hp ? ` · ${a.hp}` : ""}
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${a.pinBawaan ? "bg-sun-soft text-[#8a5a00]" : "bg-mint-soft text-[#146c43]"}`}>
                {a.pinBawaan ? "PIN awal" : "PIN pribadi"}
              </span>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-extrabold text-primary">Atur PIN</summary>
              <form action={aturPinAction} className="mt-3 grid grid-cols-2 gap-2">
                <input type="hidden" name="id" value={a.id} />
                <input name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="PIN baru (6)" aria-label={`PIN baru ${a.nama}`} className="input" />
                <input name="cadangan" inputMode="numeric" pattern="\d{5,6}" maxLength={6} placeholder={a.cadanganBawaan ? "Cadangan: 67890" : "Cadangan baru"} aria-label={`PIN cadangan ${a.nama}`} className="input" />
                <button className="btn btn-sm col-span-1">Simpan</button>
                <button name="aksi" value="reset" className="btn btn-sm btn-warn col-span-1">Reset ke 123456</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
