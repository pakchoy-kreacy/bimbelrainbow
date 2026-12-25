import { Kirim } from "@/components/kirim";
import { PilihFile } from "@/components/pilih-file";
import { profilBimbelAction, qrisAction } from "@/app/actions";
import { getDb } from "@/db";
import { infoCabang } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, type SP } from "@/components/ui";

export default async function Pengaturan({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const c = await infoCabang(getDb(), u);
  return (
    <>
      <Title back="/profil" ikon="sekolah">Pengaturan</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-black">QRIS pembayaran SPP</h2>
        <p className="text-sm font-semibold text-muted">Foto atau screenshot QRIS bimbel. Gambar ini yang dilihat orang tua di menu Bayar SPP.</p>
        {c?.qrisUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/qris?v=${encodeURIComponent(c.qrisUrl)}`} alt="QRIS bimbel saat ini" className="mx-auto max-h-72 rounded-2xl border-4 border-white shadow-md" />
        ) : (
          <p className="rounded-2xl bg-pink-soft p-4 font-bold text-pink">QRIS belum dipasang. Orang tua belum bisa membayar lewat aplikasi.</p>
        )}
        <form action={qrisAction} className="space-y-2">
          <PilihFile name="qris" accept="image/*" label="Pilih gambar QRIS" ikon="uang" />
          <Kirim className="btn w-full">{c?.qrisUrl ? "Ganti QRIS" : "Pasang QRIS"}</Kirim>
        </form>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-black">Profil bimbel</h2>
        <form action={profilBimbelAction} className="space-y-3">
          <div><label className="label" htmlFor="nama">Nama bimbel</label><input id="nama" name="nama" required defaultValue={c?.nama ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="alamat">Alamat</label><input id="alamat" name="alamat" defaultValue={c?.alamat ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="whatsapp">WhatsApp admin</label>
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={c?.whatsapp ?? ""} className="input" placeholder="08xxxxxxxxxx" />
            <p className="mt-1 text-sm font-semibold text-muted">Dipakai orang tua untuk menghubungi admin, misalnya saat lupa PIN.</p></div>
          <fieldset className="space-y-3 rounded-2xl bg-bg p-3">
            <legend className="px-1 font-black">Rekening transfer SPP</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
              <div><label className="label text-sm" htmlFor="bankNama">Bank</label><input id="bankNama" name="bankNama" defaultValue={c?.bankNama ?? ""} className="input" placeholder="BCA" /></div>
              <div><label className="label text-sm" htmlFor="bankNorek">Nomor rekening</label><input id="bankNorek" name="bankNorek" inputMode="numeric" defaultValue={c?.bankNorek ?? ""} className="input" /></div>
            </div>
            <div><label className="label text-sm" htmlFor="bankAtasNama">Atas nama</label><input id="bankAtasNama" name="bankAtasNama" defaultValue={c?.bankAtasNama ?? ""} className="input" /></div>
            <p className="text-sm font-semibold text-muted">Tampil di halaman Bayar SPP bersama QRIS. Kosongkan bila hanya menerima QRIS.</p>
          </fieldset>
          <Kirim className="btn w-full">Simpan profil</Kirim>
        </form>
      </section>

    </>
  );
}
