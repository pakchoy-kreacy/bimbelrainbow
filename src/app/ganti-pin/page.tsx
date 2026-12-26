import Image from "next/image";
import { Kirim } from "@/components/kirim";
import { gantiPinAction, keluarAction } from "@/app/actions";
import { Flash } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { PinInput } from "@/components/pin-input";
import { SkyDecor } from "@/components/sky-decor";

type SP = Promise<{ err?: string }>;

export default async function GantiPin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("tutor", "admin");
  const sp = await searchParams;
  return (
    <main className="sky relative min-h-dvh overflow-hidden">
      <SkyDecor />
      <div className="relative mx-auto max-w-md space-y-5 px-5 py-8">
      <div className="flex items-center gap-4">
        <Image src="/brand/bintang.png" alt="" width={72} height={72} className="h-18 w-18 rounded-3xl border-4 border-white" />
        <div>
          <h1 className="text-2xl font-black">Buat PIN baru</h1>
          <p className="font-bold text-white/90">
            {u.wajibGantiPin ? "Demi keamanan, ganti PIN awal sebelum lanjut." : "Ganti PIN masuk Anda."}
          </p>
        </div>
      </div>
      <Flash err={sp.err} />
      <form action={gantiPinAction} className="card space-y-4 p-5 text-ink">
        <div><label className="label" htmlFor="pinLama">PIN sekarang</label>
          <PinInput id="pinLama" name="pinLama" /></div>
        <div><label className="label" htmlFor="pinBaru">PIN baru (6 angka)</label>
          <PinInput id="pinBaru" name="pinBaru" pattern="\d{6}" autoComplete="new-password" /></div>
        <div><label className="label" htmlFor="pinBaru2">Ulangi PIN baru</label>
          <PinInput id="pinBaru2" name="pinBaru2" pattern="\d{6}" autoComplete="new-password" /></div>
        <Kirim className="btn w-full text-lg">Simpan PIN</Kirim>
      </form>
      <form action={keluarAction}><Kirim className="btn btn-soft w-full">Keluar</Kirim></form>
      </div>
    </main>
  );
}
