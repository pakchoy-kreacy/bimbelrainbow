import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { Flash } from "@/components/ui";
import { InstallButton } from "@/components/install-button";
import { getUser, homeFor } from "@/lib/session";

type SP = Promise<{ err?: string; msg?: string; peran?: string }>;

export default async function Login({ searchParams }: { searchParams: SP }) {
  const u = await getUser();
  if (u) redirect(homeFor(u.role));
  const sp = await searchParams;
  const staf = sp.peran === "staf";
  return (
    <main className="mx-auto min-h-dvh max-w-md pb-10">
      <div className="relative">
        <Image src="/brand/anak.jpg" alt="Anak-anak Bimba Rainbow Kids bermain di depan sekolah" width={900} height={452} priority
          className="h-56 w-full rounded-b-[2.5rem] object-cover" />
        <Image src="/brand/logo.jpg" alt="Logo Bimba Rainbow Kids" width={112} height={112}
          className="absolute -bottom-12 left-1/2 h-28 w-28 -translate-x-1/2 rounded-[2rem] border-4 border-bg" />
      </div>
      <div className="space-y-5 px-5 pt-16">
        <div className="text-center">
          <h1 className="text-[1.75rem] font-black leading-tight text-primary">Halo, selamat datang!</h1>
          <p className="mt-1 font-semibold text-muted">Pantau belajar si kecil di Rainbow Kids.</p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-primary-soft p-1" role="tablist" aria-label="Masuk sebagai">
          <Link href="/login" role="tab" aria-selected={!staf}
            className={`rounded-xl py-3 text-center font-extrabold ${!staf ? "bg-white text-primary" : "text-primary/70"}`}>Orang Tua</Link>
          <Link href="/login?peran=staf" role="tab" aria-selected={staf}
            className={`rounded-xl py-3 text-center font-extrabold ${staf ? "bg-white text-primary" : "text-primary/70"}`}>Guru & Admin</Link>
        </div>

        <Flash err={sp.err} msg={sp.msg} />

        <form action={loginAction} className="card space-y-4 p-5">
          <input type="hidden" name="peran" value={staf ? "staf" : "ortu"} />
          <div>
            <label className="label" htmlFor="nama">{staf ? "Nama" : "Nama anak"}</label>
            <input id="nama" name="nama" required autoComplete="username" className="input"
              placeholder={staf ? "Nama Anda" : "Nama panggilan di bimbel"} />
          </div>
          <div>
            <label className="label" htmlFor="pin">PIN</label>
            <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{5,6}" maxLength={6} required
              autoComplete="current-password" className="input pin" />
          </div>
          <button className="btn w-full text-lg">Masuk</button>
          <p className="text-center text-sm font-semibold text-muted">
            Pertama kali? PIN awal <b className="text-ink">123456</b>. Lupa PIN? Hubungi admin bimbel.
          </p>
        </form>

        <InstallButton />
      </div>
    </main>
  );
}
