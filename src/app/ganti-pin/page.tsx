import Image from "next/image";
import { gantiPinAction, keluarAction } from "@/app/actions";
import { Flash } from "@/components/ui";
import { requireUser } from "@/lib/session";

type SP = Promise<{ err?: string }>;

export default async function GantiPin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser();
  const sp = await searchParams;
  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-5 px-5 py-8">
      <div className="flex items-center gap-4">
        <Image src="/brand/bintang.png" alt="" width={72} height={72} className="h-18 w-18 rounded-3xl" />
        <div>
          <h1 className="text-2xl font-black text-primary">Buat PIN baru</h1>
          <p className="font-semibold text-muted">
            {u.wajibGantiPin ? "Demi keamanan, ganti PIN awal sebelum lanjut." : "Ganti PIN masuk Anda."}
          </p>
        </div>
      </div>
      <Flash err={sp.err} />
      <form action={gantiPinAction} className="card space-y-4 p-5">
        <div><label className="label" htmlFor="pinLama">PIN sekarang</label>
          <input id="pinLama" name="pinLama" type="password" inputMode="numeric" maxLength={6} required className="input pin" /></div>
        <div><label className="label" htmlFor="pinBaru">PIN baru (6 angka)</label>
          <input id="pinBaru" name="pinBaru" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="input pin" /></div>
        <div><label className="label" htmlFor="pinBaru2">Ulangi PIN baru</label>
          <input id="pinBaru2" name="pinBaru2" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="input pin" /></div>
        <button className="btn w-full text-lg">Simpan PIN</button>
      </form>
      <form action={keluarAction}><button className="btn btn-soft w-full">Keluar</button></form>
    </main>
  );
}
