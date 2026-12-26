import { simpanBiodataAction } from "@/app/actions";
import { getDb } from "@/db";
import { getBiodata, listMurid } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Flash, Pilih, Title, type SP } from "@/components/ui";
import { Kirim } from "@/components/kirim";
import { InputTanggal } from "@/components/input-tanggal";

const AGAMA = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"];

export default async function Biodata({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu", "admin");
  const sp = await searchParams;
  const db = getDb();
  const anak = u.role === "ortu" ? await listMurid(db, u) : [];
  const id = u.role === "ortu" ? (await pilihAnak(anak, sp.anak))?.id : Number(sp.anak);
  if (!id) return <><Title back="/beranda" ikon="catatan">Biodata anak</Title><p className="card p-4 font-semibold text-muted">Belum ada anak.</p></>;
  const { murid, terisi, biodata: b } = await getBiodata(db, u, id);
  if (u.role === "ortu" && terisi) return (
    <>
      <Title back="/beranda" ikon="catatan">Biodata {murid.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={id} base="/biodata" />
      <p className="card p-5 font-bold">Biodata sudah terisi. Demi keamanan, isinya hanya bisa dilihat dan diubah admin bimbel. Hubungi admin bila ada yang perlu diperbaiki.</p>
    </>
  );
  const f = (k: keyof NonNullable<typeof b>) => (b?.[k] as string | null | undefined) ?? "";
  return (
    <>
      <Title back={u.role === "admin" ? "/admin/murid" : "/beranda"} ikon="catatan">Biodata {murid.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={id} base="/biodata" />
      <p className="rounded-2xl bg-sun-soft p-4 text-sm font-bold">Isi sesuai <b>akta kelahiran</b>. Setelah disimpan, data hanya bisa dilihat admin bimbel.</p>
      <form action={simpanBiodataAction} className="card space-y-3 p-5">
        <input type="hidden" name="muridId" value={murid.id} />
        <h2 className="font-black">Data anak</h2>
        <div><label className="label" htmlFor="namaLengkap">Nama lengkap (sesuai akta) *</label><input id="namaLengkap" name="namaLengkap" required defaultValue={f("namaLengkap")} className="input" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="tempatLahir">Tempat lahir *</label><input id="tempatLahir" name="tempatLahir" required defaultValue={f("tempatLahir")} className="input" /></div>
          <div><label className="label" htmlFor="jenisKelamin">Jenis kelamin *</label>
            <select id="jenisKelamin" name="jenisKelamin" required defaultValue={f("jenisKelamin")} className="input"><option value="" disabled>Pilih</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
        </div>
        <div><label className="label" htmlFor="tglLahir">Tanggal lahir *</label><InputTanggal id="tglLahir" name="tglLahir" defaultValue={f("tglLahir") || (u.role === "admin" && murid.tglLahir) || ""} required /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="agama">Agama</label>
            <select id="agama" name="agama" defaultValue={f("agama")} className="input"><option value="">Pilih</option>{AGAMA.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label" htmlFor="anakKe">Anak ke-</label><input id="anakKe" name="anakKe" type="number" min={1} max={20} defaultValue={b?.anakKe ?? ""} className="input" /></div>
        </div>
        <div><label className="label" htmlFor="noAkta">Nomor akta kelahiran</label><input id="noAkta" name="noAkta" defaultValue={f("noAkta")} className="input" /></div>

        <h2 className="pt-2 font-black">Data orang tua</h2>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="namaAyah">Nama ayah</label><input id="namaAyah" name="namaAyah" defaultValue={f("namaAyah")} className="input" /></div>
          <div><label className="label" htmlFor="namaIbu">Nama ibu</label><input id="namaIbu" name="namaIbu" defaultValue={f("namaIbu")} className="input" /></div>
          <div><label className="label" htmlFor="pekerjaanAyah">Pekerjaan ayah</label><input id="pekerjaanAyah" name="pekerjaanAyah" defaultValue={f("pekerjaanAyah")} className="input" /></div>
          <div><label className="label" htmlFor="pekerjaanIbu">Pekerjaan ibu</label><input id="pekerjaanIbu" name="pekerjaanIbu" defaultValue={f("pekerjaanIbu")} className="input" /></div>
          <div><label className="label" htmlFor="hpAyah">No HP ayah</label><input id="hpAyah" name="hpAyah" type="tel" inputMode="tel" defaultValue={f("hpAyah")} className="input" /></div>
          <div><label className="label" htmlFor="hpIbu">No HP ibu</label><input id="hpIbu" name="hpIbu" type="tel" inputMode="tel" defaultValue={f("hpIbu")} className="input" /></div>
        </div>
        <div><label className="label" htmlFor="alamat">Alamat rumah</label><textarea id="alamat" name="alamat" rows={2} defaultValue={f("alamat")} className="input" /></div>
        <Kirim className="btn w-full">{b ? "Simpan perubahan" : "Simpan biodata"}</Kirim>
      </form>
    </>
  );
}
