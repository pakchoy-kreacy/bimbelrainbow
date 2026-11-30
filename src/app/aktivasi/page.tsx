import Link from "next/link";
import { aktivasiAction } from "@/app/actions";
import { Flash, type SP } from "@/components/ui";

export default async function Aktivasi({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-8">
      <h1 className="text-2xl font-extrabold text-primary">Aktivasi akun</h1>
      <p className="text-muted">Masukkan nomor HP dan kode aktivasi dari admin bimbel, lalu buat PIN 6 angka.</p>
      <Flash err={sp.err} />
      <form action={aktivasiAction} className="card space-y-4 p-5">
        <div><label className="label" htmlFor="hp">Nomor HP</label><input id="hp" name="hp" type="tel" inputMode="tel" required className="input" /></div>
        <div><label className="label" htmlFor="kode">Kode aktivasi</label><input id="kode" name="kode" inputMode="numeric" required className="input" /></div>
        <div><label className="label" htmlFor="pin">Buat PIN (6 angka)</label><input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="input" /></div>
        <div><label className="label" htmlFor="pin2">Ulangi PIN</label><input id="pin2" name="pin2" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="input" /></div>
        <button className="btn w-full">Aktifkan</button>
      </form>
      <p className="text-center"><Link href="/login" className="font-bold text-primary underline">Kembali ke halaman masuk</Link></p>
    </main>
  );
}
