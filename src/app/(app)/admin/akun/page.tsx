import Link from "next/link";
import { Kirim } from "@/components/kirim";
import { aktifAkunAction, aturPinAction, buatAkunAction, ubahNamaAkunAction } from "@/app/actions";
import { Ikon } from "@/components/icons";
import { TombolUbah } from "@/components/tombol-ubah";
import { getDb } from "@/db";
import { listAkun } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title } from "@/components/ui";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

type SP = Promise<{ err?: string; msg?: string; q?: string; peran?: string }>;

const PERAN: Record<"ortu" | "tutor" | "admin", { nama: string; ikon: NamaIkon3D; bisa: string; masuk: string }> = {
  ortu: { nama: "Akun anak", ikon: "anak", bisa: "Dipakai orang tua: melihat perkembangan, jadwal, pengumuman; ajukan izin; bayar SPP.", masuk: "Orang tua masuk dengan memilih sesi dan nama anak, tanpa PIN. Ganti nama atau hapus anak lewat menu Murid." },
  tutor: { nama: "Guru", ikon: "pensil", bisa: "Mengajar, lalu merekap perkembangan belajar (nilai, modul, catatan) dan kehadiran di kelasnya; setujui izin.", masuk: "Masuk dengan namanya." },
  admin: { nama: "Admin", ikon: "kunci", bisa: "Merekap administrasi (murid, SPP, akun, pengaturan) dan bisa mengakses semua menu, termasuk sesi semua guru.", masuk: "Masuk dengan namanya." },
};

export default async function Akun({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const semua = (await listAkun(getDb(), u)).filter((a) => a.aktif || a.role !== "ortu");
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

      <form role="search">
        {peran && <input type="hidden" name="peran" value={peran} />}
        <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Cari nama atau anak" aria-label="Cari akun" className="input" />
      </form>
      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-primary-soft p-1" aria-label="Saring peran">
        {[["", `Semua (${semua.length})`], ["ortu", `Anak (${jumlah("ortu")})`], ["tutor", `Guru (${jumlah("tutor")})`], ["admin", `Admin (${jumlah("admin")})`]].map(([r, t]) => (
          <Link key={r} href={tautan(r)} aria-current={peran === r ? "true" : undefined}
            className={`grow whitespace-nowrap rounded-xl px-1.5 py-2.5 text-center text-[.8rem] font-black ${peran === r ? "bg-white text-primary shadow-sm" : "text-primary/75"}`}>{t}</Link>
        ))}
      </div>
      {akun.length === 0 && <p className="card p-4 font-semibold text-muted">Tidak ada akun yang cocok{q ? ` dengan "${sp.q}"` : ""}.</p>}

      {akun.length > 0 && (
        <ul className="card divide-y divide-line overflow-hidden p-0">
          {akun.map((a) => (
            <li key={a.id} className="relative">
              <div className="absolute right-3 top-3 z-10 flex gap-1.5">
                {a.role !== "ortu" && <TombolUbah target={`ubah-${a.id}`} label={`Ubah ${a.nama}`} />}
                {a.role !== "ortu" && a.aktif && a.id !== u.id && (
                  <form action={aktifAkunAction}><input type="hidden" name="id" value={a.id} />
                    <Kirim name="aksi" value="nonaktif" title="Hapus" aria-label={`Hapus akun ${a.nama}`} className="grid h-11 w-11 place-items-center rounded-2xl bg-[#ffe1e1] text-[#b42318] active:scale-90"
                      konfirmasi={`Hapus akun ${a.nama}? Akun tidak bisa masuk lagi, tetapi catatan lamanya tetap ada.`}><Ikon n="sampah" className="h-5 w-5" /></Kirim></form>
                )}
              </div>
              <details>
                <summary className="flex cursor-pointer items-center gap-3 px-4 py-3.5 after:hidden">
                  <Ikon3D n={PERAN[a.role].ikon} size={34} />
                  <span className={`min-w-0 flex-1 ${a.role === "ortu" ? "" : "pr-24"}`}>
                    <span className="block truncate font-black">{a.role === "ortu" && a.anak ? a.anak : a.nama}</span>
                    <span className="block truncate text-xs font-bold text-muted">{PERAN[a.role].nama}{a.aktif ? "" : " · nonaktif"}{a.hp ? ` · ${a.hp}` : ""}</span>
                  {a.role !== "ortu" && <span className={`flex items-center gap-1.5 text-xs font-bold ${a.pinBawaan ? "text-[#8a5a00]" : "text-mint"}`}>
                    <span className={`h-2 w-2 rounded-full ${a.pinBawaan ? "bg-sun-dark" : "bg-mint"}`} />{a.pinBawaan ? "PIN awal" : "PIN pribadi"}
                  </span>}
                  </span>
                </summary>
                {a.role === "ortu" ? <p className="bg-bg px-4 pb-4 pt-1 text-sm font-semibold text-muted">{PERAN.ortu.masuk}</p> : <form id={`pin-${a.id}`} action={aturPinAction} className="space-y-2 bg-bg px-4 pb-4 pt-1">
                  <input type="hidden" name="id" value={a.id} />
                  <p className="text-sm font-semibold text-muted">{PERAN[a.role].masuk}</p>
                  <Kirim name="aksi" value="reset" className="btn btn-sun w-full">Lupa PIN: reset ke 123456</Kirim>
                  <div className="flex gap-2">
                    <input name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="atau PIN baru 6 angka" aria-label={`PIN baru ${a.nama}`} className="input min-w-0 flex-1" />
                    <Kirim className="btn btn-soft !px-4">Simpan</Kirim>
                  </div>
                </form>}
                {a.role !== "ortu" && (
                  <form id={`ubah-${a.id}`} action={ubahNamaAkunAction} className="space-y-2 border-t-2 border-dashed border-line bg-bg p-4">
                    <input type="hidden" name="id" value={a.id} />
                    <label className="label text-sm" htmlFor={`nm-${a.id}`}>Nama</label>
                    <input id={`nm-${a.id}`} name="nama" defaultValue={a.nama} required className="input" />
                    <label className="label text-sm" htmlFor={`hp-${a.id}`}>No HP / WhatsApp</label>
                    <input id={`hp-${a.id}`} name="hp" type="tel" inputMode="tel" defaultValue={a.hp ?? ""} placeholder="08xxxxxxxxxx" className="input" />
                    <Kirim className="btn w-full">Simpan data</Kirim>
                  </form>
                )}
                {a.role !== "ortu" && !a.aktif && (
                  <form action={aktifAkunAction} className="bg-bg px-4 pb-4">
                    <input type="hidden" name="id" value={a.id} />
                    <Kirim name="aksi" value="aktifkan" className="btn btn-soft w-full">Aktifkan lagi</Kirim>
                  </form>
                )}
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
