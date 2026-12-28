import Image from "next/image";
import { Kirim } from "@/components/kirim";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { Flash } from "@/components/ui";
import { InstallButton } from "@/components/install-button";
import { PinInput } from "@/components/pin-input";
import { SkyDecor } from "@/components/sky-decor";
import { getUser, homeFor } from "@/lib/session";
import { getDb } from "@/db";
import { namaStafLogin, waAdminPublik } from "@/lib/auth-core";
import { daftarMasukAnak } from "@/lib/data";

type SP = Promise<{ err?: string; msg?: string; peran?: string }>;

export default async function Login({ searchParams }: { searchParams: SP }) {
  const u = await getUser();
  if (u) redirect(homeFor(u.role));
  const sp = await searchParams;
  const staf = sp.peran === "staf";
  const daftarStaf = staf ? await namaStafLogin(getDb()) : [];
  const [daftarAnak, waAdmin] = await Promise.all([staf ? [] : daftarMasukAnak(getDb()), waAdminPublik(getDb())]);
  return (
    <main className="sky relative min-h-dvh overflow-hidden">
      <SkyDecor />
      <div className="relative mx-auto max-w-md px-5 pb-10 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <div className="flex items-center gap-3">
          <Image src="/brand/logo.jpg" alt="Logo Bimba Rainbow Kids" width={64} height={64} priority className="rounded-[1.25rem] border-[3px] border-white" />
          <div className="leading-tight">
            <div className="text-xl font-black">Rainbow Kids</div>
            <div className="text-sm font-bold text-white/85">Belajar ceria, bermain sambil berkarya</div>
          </div>
        </div>

        <Image src="/brand/anak.jpg" alt="Anak-anak Bimba Rainbow Kids bermain di depan sekolah" width={900} height={452} priority
          className="mt-5 aspect-[2/1] w-full rounded-[2rem] border-4 border-white object-cover shadow-[0_12px_30px_-12px_rgb(0_0_0/0.4)]" />

        <div className="relative -mt-6 space-y-4 rounded-[2rem] bg-bg p-5 text-ink shadow-[0_12px_30px_-12px_rgb(0_0_0/0.35)]">
          <div className="text-center">
            <h1 className="text-[1.65rem] font-black leading-tight text-primary">Halo, selamat datang!</h1>
            <p className="font-bold text-muted">Pantau belajar si kecil setiap hari.</p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-[1.25rem] bg-primary-soft p-1.5" role="tablist" aria-label="Masuk sebagai">
            <Link href="/login" role="tab" aria-selected={!staf}
              className={`rounded-2xl py-3 text-center font-black ${!staf ? "bg-primary text-white shadow-[0_3px_0_var(--primary-dark)]" : "text-primary"}`}>Orang tua</Link>
            <Link href="/login?peran=staf" role="tab" aria-selected={staf}
              className={`rounded-2xl py-3 text-center font-black ${staf ? "bg-primary text-white shadow-[0_3px_0_var(--primary-dark)]" : "text-primary"}`}>Guru & admin</Link>
          </div>

          <Flash err={sp.err} msg={sp.msg} />

          <form action={loginAction} className="space-y-4">
            <input type="hidden" name="peran" value={staf ? "staf" : "ortu"} />
            {staf ? (
              <div>
                <label className="label" htmlFor="nama">Pilih nama Anda</label>
                <select id="nama" name="nama" required defaultValue="" className="input">
                  <option value="" disabled>Pilih nama</option>
                  {daftarStaf.map((x) => (
                    <option key={x.nama} value={x.nama}>{x.nama}{x.role === "admin" ? " (Admin)" : ""}</option>
                  ))}
                </select>
              </div>
            ) : daftarAnak.length ? (
              <div>
                <label className="label" htmlFor="nama">Nama anak</label>
                <select id="nama" name="anak" required defaultValue="" className="input">
                  <option value="" disabled>Pilih nama anak</option>
                  {daftarAnak.map((d) => (
                    <optgroup key={d.kelas} label={d.kelas}>
                      {d.anak.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            ) : (
              <p className="rounded-2xl bg-sun-soft p-4 font-bold">Data murid belum diisi. Hubungi admin bimbel.</p>
            )}
            {staf && (
              <div>
                <label className="label" htmlFor="pin">PIN</label>
                <PinInput id="pin" name="pin" pattern="\d{5,12}" maks={12} />
              </div>
            )}
            <Kirim className="btn w-full text-lg">Masuk</Kirim>
            <p className="text-center text-sm font-bold text-muted">
              {staf && <>Pertama kali? PIN awal <b className="text-ink">123456</b>. </>}Cukup masuk sekali, HP akan mengingat Anda.
            </p>
            {waAdmin ? (
              <a href={waAdmin} target="_blank" rel="noopener noreferrer" className="block text-center text-sm font-black text-primary underline">{staf ? "Lupa PIN?" : "Ada kendala?"} Chat admin lewat WhatsApp</a>
            ) : (
              <p className="text-center text-sm font-bold text-muted">{staf ? "Lupa PIN? Hubungi admin bimbel untuk reset." : "Ada kendala? Hubungi admin bimbel."}</p>
            )}
          </form>
        </div>

        <InstallButton className="mt-5" />
      </div>
    </main>
  );
}
