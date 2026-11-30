import Image from "next/image";
import Link from "next/link";
import { loginAction } from "@/app/actions";
import { Flash, type SP } from "@/components/ui";

export default async function Login({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-8">
      <Image src="/brand/logo.jpg" alt="Bimba Rainbow Kids" width={200} height={200} priority className="mx-auto rounded-3xl" />
      <h1 className="text-center text-2xl font-extrabold text-primary">Selamat datang!</h1>
      <p className="text-center text-muted">Pantau perkembangan belajar anak di satu tempat.</p>
      <Flash err={sp.err} msg={sp.msg} />
      <form action={loginAction} className="card space-y-4 p-5">
        <div>
          <label className="label" htmlFor="hp">Nomor HP</label>
          <input id="hp" name="hp" type="tel" inputMode="tel" autoComplete="tel" required className="input" placeholder="08xxxxxxxxxx" />
        </div>
        <div>
          <label className="label" htmlFor="pin">PIN (6 angka)</label>
          <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="current-password" required className="input" />
        </div>
        <button className="btn w-full">Masuk</button>
      </form>
      <p className="text-center">Belum punya PIN? <Link href="/aktivasi" className="font-bold text-primary underline">Aktivasi akun</Link></p>
      <p className="text-center text-sm text-muted">Lupa PIN? Hubungi admin bimbel.</p>
    </main>
  );
}
