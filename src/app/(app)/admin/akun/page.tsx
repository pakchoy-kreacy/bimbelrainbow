import Link from "next/link";
import { Kirim } from "@/components/kirim";
import { aturPinAction, buatAkunAction } from "@/app/actions";
import { getDb } from "@/db";
import { listAkun } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title } from "@/components/ui";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

type SP = Promise<{ err?: string; msg?: string; q?: string; peran?: string }>;

const PERAN: Record<"ortu" | "tutor" | "admin", { nama: string; ikon: NamaIkon3D; bisa: string; masuk: string }> = {
  ortu: { nama: "Akun anak", ikon: "anak", bisa: "Dipakai orang tua: melihat perkembangan, jadwal, pengumuman; ajukan izin; bayar SPP.", masuk: "Orang tua masuk dengan memilih kelas dan nama anak." },
  tutor: { nama: "Guru", ikon: "pensil", bisa: "Mengajar, lalu merekap perkembangan belajar (nilai, modul, catatan) dan kehadiran di kelasnya; setujui izin.", masuk: "Masuk dengan namanya." },
  admin: { nama: "Admin", ikon: "kunci", bisa: "Merekap administrasi (murid, SPP, akun, pengaturan) dan bisa mengakses semua menu, termasuk kelas semua guru.", masuk: "Masuk dengan namanya." },
};

export default async function Akun({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const semua = await listAkun(getDb(), u);
  const q = (sp.q ?? "").trim().toLowerCase();
  const peran = sp.peran === "ortu" || sp.peran === "tutor" || sp.peran === "admin" ? sp.peran : "";
  const akun = semua.filter((a) => (!peran || a.role === peran)
    && (!q || a.nama.toLowerCase().includes(q) || (a.anak ?? "").toLowerCase().includes(q) || (a.hp ?? "").includes(q)));
  const jumlah = (r: string) => semua.filter((a) => a.role === r).length;
  const tautan = (r: string) => `/admin/akun?${new URLSearchParams({ ...(r ? { peran: r } : {}), ...(q ? { q } : {}) })}`;

  return (
    <>
      <Title back="/profil" ikon="kunci">Akun & PIN</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah akun</summary>
        <form action={buatAkunAction} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="label">Peran</legend>
            {(["tutor", "admin"] as const).map((r, i) => (
              <label key={r} className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-line p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input type="radio" name="role" value={r} defaultChecked={i === 0} className="mt-1.5 h-5 w-5 accent-[var(--primary)]" />
                <Ikon3D n={PERAN[r].ikon} size={36} />
                <span>
                  <span className="block font-black">{PERAN[r].nama}</span>
                  <span className="block text-sm font-semibold text-muted">{PERAN[r].bisa}</span>
                </span>
              </label>
            ))}
            <p className="text-sm font-semibold text-muted">Akun untuk orang tua tidak perlu dibuat di sini: setiap murid yang ditambahkan di menu Murid otomatis bisa dipakai masuk.</p>
          </fieldset>
          <div><label className="label" htmlFor="nama">Nama</label><input id="nama" name="nama" required className="input" placeholder="Nama yang dipilih saat masuk" /></div>
          <div><label className="label" htmlFor="hp">No HP / WhatsApp (opsional)</label><input id="hp" name="hp" type="tel" inputMode="tel" className="input" placeholder="08xxxxxxxxxx" />
            <p className="mt-1 text-sm font-semibold text-muted">Untuk guru, nomor ini dipakai tombol "Chat Tutor" orang tua.</p></div>
          <input type="hidden" name="whatsapp" value="" />
          <Kirim className="btn w-full">Buat akun (PIN awal 123456)</Kirim>
        </form>
      </details>

      <form role="search" className="flex gap-2">
        {peran && <input type="hidden" name="peran" value={peran} />}
        <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Cari nama atau anak" aria-label="Cari akun" className="input" />
        <Kirim className="btn btn-soft !px-4">Cari</Kirim>
      </form>
      <div className="flex flex-wrap gap-2" aria-label="Saring peran">
        {[["", `Semua (${semua.length})`], ["ortu", `Anak (${jumlah("ortu")})`], ["tutor", `Guru (${jumlah("tutor")})`], ["admin", `Admin (${jumlah("admin")})`]].map(([r, t]) => (
          <Link key={r} href={tautan(r)} aria-current={peran === r ? "true" : undefined}
            className={`btn btn-sm ${peran === r ? "" : "btn-soft"}`}>{t}</Link>
        ))}
      </div>
      {akun.length === 0 && <p className="card p-4 font-semibold text-muted">Tidak ada akun yang cocok{q ? ` dengan "${sp.q}"` : ""}.</p>}

      <ul className="space-y-3">
        {akun.map((a) => (
          <li key={a.id} className="card space-y-3 p-4">
            <div className="flex items-start gap-3">
              <Ikon3D n={PERAN[a.role].ikon} size={36} />
              <div className="flex-1">
                <div className="font-black">{a.role === "ortu" && a.anak ? a.anak : a.nama}</div>
                <div className="text-sm font-semibold text-muted">
                  {PERAN[a.role].nama}{a.hp ? ` · ${a.hp}` : ""}
                </div>
                <div className="text-xs font-bold text-muted">{PERAN[a.role].masuk}</div>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${a.pinBawaan ? "bg-sun-soft text-[#8a5a00]" : "bg-mint-soft text-mint"}`}>
                {a.pinBawaan ? "Belum ganti PIN" : "PIN pribadi"}
              </span>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-black text-primary">Lupa PIN / atur PIN</summary>
              <form action={aturPinAction} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={a.id} />
                <Kirim name="aksi" value="reset" className="btn btn-sm btn-sun w-full">Reset ke PIN awal 123456</Kirim>
                <div className="flex gap-2">
                  <input name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="atau PIN baru 6 angka" aria-label={`PIN baru ${a.nama}`} className="input" />
                  <Kirim className="btn btn-sm btn-soft !min-h-[54px] whitespace-nowrap">Simpan</Kirim>
                </div>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
