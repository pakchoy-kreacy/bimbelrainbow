import Link from "next/link";
import { InputTanggal } from "@/components/input-tanggal";
import { PilihFile } from "@/components/pilih-file";
import { Kirim } from "@/components/kirim";
import { sppMuridAction, ubahNamaMuridAction, pulihkanMuridAction, arsipMuridAction, hapusMuridAction, gabungMuridAction, buatMuridAction, imporAction } from "@/app/actions";
import { getDb } from "@/db";
import { listKelas, listMurid, listMuridArsip, rekapBiodata } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { PANDUAN_KOLOM } from "@/lib/excel";
import { Kosong, Flash, Title, rupiah, type SP } from "@/components/ui";
import { TombolUbah } from "@/components/tombol-ubah";
import { Ikon } from "@/components/icons";

const kunciNama = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, "");

export default async function MuridPage({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [murid, kelas, bio, arsip] = await Promise.all([listMurid(db, u), listKelas(db, u), rekapBiodata(db, u), listMuridArsip(db, u)]);
  const lengkap = new Set(bio.filter((r) => r.b).map((r) => r.muridId));
  // Nama dobel: sama bila huruf & angkanya sama (abaikan titik, spasi, besar kecil huruf).
  const grup = new Map<string, typeof murid>();
  for (const m of murid) grup.set(kunciNama(m.nama), [...(grup.get(kunciNama(m.nama)) ?? []), m]);
  const dobel: [typeof murid[number], typeof murid[number]][] = [];
  for (const g of grup.values()) {
    if (g.length < 2) continue;
    const skor = (m: typeof murid[number]) => (lengkap.has(m.id) ? 0 : 2) + (/[.,;]$/.test(m.nama) ? 1 : 0);
    const [ke, ...sisa] = [...g].sort((a, b) => skor(a) - skor(b) || a.id - b.id);
    for (const dari of sisa) dobel.push([dari, ke]);
  }
  return (
    <>
      <Title back="/admin" ikon="anak">Data murid</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <details className="card p-5" open={murid.length === 0}>
        <summary className="cursor-pointer text-lg font-black">Impor dari Excel</summary>
      <form action={imporAction} className="mt-3 space-y-3">
        <ol className="space-y-1 text-sm font-semibold">
          <li><b>1.</b> Unduh template, isi lembar <b>Murid</b> (satu baris satu anak).</li>
          <li><b>2.</b> Simpan sebagai .xlsx, lalu pilih file di bawah dan ketuk Impor.</li>
          <li><b>3.</b> Setiap anak otomatis bisa dipakai masuk oleh orang tuanya, tanpa PIN. Sesi, level, dan guru yang belum ada dibuat otomatis.</li>
        </ol>
        <details className="rounded-2xl bg-bg p-3">
          <summary className="cursor-pointer text-sm font-black text-primary">Penjelasan tiap kolom</summary>
          <dl className="mt-2 space-y-2 text-sm">
            {PANDUAN_KOLOM.map(([k, w, d]) => (
              <div key={k}><dt className="font-black">{k} <span className="font-bold text-muted">({w})</span></dt><dd className="font-semibold text-muted">{d}</dd></div>
            ))}
          </dl>
        </details>
        <Link href="/api/template-impor" className="btn btn-soft w-full" prefetch={false}><Ikon n="unduh" /> Unduh template Excel</Link>
        <PilihFile name="excel" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" label="Pilih file Excel (.xlsx)" ikon="catatan" />
        <Kirim className="btn w-full">Impor</Kirim>
      </form>
      </details>

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah satu murid</summary>
        <form action={buatMuridAction} className="mt-4 space-y-3">
          <div><label className="label" htmlFor="nama">Nama anak (dipakai orang tua untuk masuk)</label><input id="nama" name="nama" required className="input" /></div>
          <div><label className="label" htmlFor="tglLahir">Tanggal lahir</label><InputTanggal id="tglLahir" name="tglLahir" /></div>
          <div><label className="label" htmlFor="hp">No HP orang tua (opsional)</label><input id="hp" name="hp" type="tel" inputMode="tel" className="input" placeholder="08xxxxxxxxxx" /></div>
          <div><label className="label" htmlFor="kelasId">Sesi</label>
            <select id="kelasId" name="kelasId" className="input"><option value="0">Belum ada sesi</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
          <Kirim className="btn w-full">Tambah murid</Kirim>
          <p className="text-sm font-semibold text-muted">Orang tua langsung bisa masuk: pilih sesi, pilih nama anak, tanpa PIN.</p>
        </form>
      </details>

      <section className="card flex items-center gap-3 p-4">
        <div className="flex-1">
          <p className="font-black">Biodata (sesuai akta)</p>
          <p className="text-sm font-semibold text-muted">{lengkap.size} dari {murid.length} sudah diisi orang tua</p>
        </div>
        <a href="/api/biodata" className="btn btn-sm shrink-0"><Ikon n="unduh" /> Rekap Excel</a>
      </section>
      {dobel.length > 0 && (
        <section className="card space-y-3 border-2 border-sun p-4">
          <div>
            <h2 className="font-black">{dobel.length} nama terlihat dobel</h2>
            <p className="text-sm font-semibold text-muted">Gabungkan agar absen, nilai, dan SPP-nya pindah ke nama yang benar, lalu nama dobel hilang.</p>
          </div>
          <ul className="space-y-2">
            {dobel.map(([dari, ke]) => (
              <li key={dari.id}>
                <form action={gabungMuridAction} className="flex items-center gap-2 rounded-2xl bg-bg p-2 pl-3">
                  <input type="hidden" name="id" value={dari.id} /><input type="hidden" name="keId" value={ke.id} />
                  <span className="min-w-0 flex-1 text-sm font-bold"><b className="text-[#b42318]">{dari.nama}</b> → <b>{ke.nama}</b></span>
                  <Kirim konfirmasi={`Gabungkan "${dari.nama}" ke "${ke.nama}"? Nama "${dari.nama}" akan hilang.`} className="btn btn-sm btn-sun shrink-0">Gabungkan</Kirim>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="font-black">{murid.length} murid aktif</h2>
      {murid.length === 0 && <Kosong ikon="anak" judul="Belum ada murid">Mulai dengan impor Excel di atas.</Kosong>}
      {murid.length > 0 && (
        <ul className="card divide-y divide-line overflow-hidden p-0">
          {murid.map((m) => (
            <li key={m.id} className="relative">
              <div className="absolute right-3 top-3 z-10 flex gap-1.5">
                <TombolUbah target={`ubah-${m.id}`} label={`Ubah ${m.nama}`} />
                <TombolUbah hapus target={`hapus-${m.id}`} label={`Hapus ${m.nama}`} />
              </div>
              <details>
                <summary className="flex cursor-pointer items-center gap-3 px-4 py-3.5 after:hidden">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft font-black text-primary">{m.nama.charAt(0)}</span>
                  <span className="min-w-0 flex-1 pr-24">
                    <span className="block truncate font-black">{m.nama}</span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
                      <span className={`h-2 w-2 rounded-full ${lengkap.has(m.id) ? "bg-mint" : "bg-pink"}`} />
                      {lengkap.has(m.id) ? "Biodata lengkap" : "Biodata belum diisi"}
                    </span>
                    {m.sppBulanan ? <span className="block text-xs font-bold text-muted">SPP {rupiah(m.sppBulanan)}</span> : null}
                  </span>
                </summary>
                <div className="space-y-3 bg-bg px-4 pb-4 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/anak/${m.id}`} className="btn btn-soft btn-sm">Perkembangan</Link>
                    <Link href={`/biodata?anak=${m.id}`} className="btn btn-soft btn-sm">Biodata</Link>
                    <Link href={`/admin/murid/jadwal?anak=${m.id}`} className="btn btn-soft btn-sm col-span-2"><Ikon n="kalender" className="h-5 w-5" /> Jadwal les</Link>
                  </div>
                  <form id={`ubah-${m.id}`} action={ubahNamaMuridAction} className="space-y-1">
                    <input type="hidden" name="id" value={m.id} />
                    <label className="label text-sm" htmlFor={`nama-${m.id}`}>Nama anak (dipakai untuk masuk)</label>
                    <div className="flex gap-2">
                      <input id={`nama-${m.id}`} name="nama" defaultValue={m.nama} required className="input min-w-0 flex-1" />
                      <Kirim className="btn !px-4">Simpan</Kirim>
                    </div>
                  </form>
                  <form action={sppMuridAction} className="space-y-1">
                    <input type="hidden" name="id" value={m.id} />
                    <label className="label text-sm" htmlFor={`spp-${m.id}`}>SPP khusus anak ini</label>
                    <div className="flex gap-2">
                      <input id={`spp-${m.id}`} name="spp" inputMode="numeric" defaultValue={m.sppBulanan ?? ""} placeholder="Kosongkan = nominal umum" className="input min-w-0 flex-1" />
                      <Kirim className="btn !px-4">Simpan</Kirim>
                    </div>
                  </form>
                  {murid.length > 1 && (
                    <form action={gabungMuridAction} className="space-y-1">
                      <input type="hidden" name="id" value={m.id} />
                      <label className="label text-sm" htmlFor={`gabung-${m.id}`}>Nama dobel? Gabungkan ke</label>
                      <div className="flex gap-2">
                        <select id={`gabung-${m.id}`} name="keId" required className="input min-w-0 flex-1" defaultValue={(kunciNama(m.nama) && murid.find((x) => x.id !== m.id && kunciNama(x.nama) === kunciNama(m.nama))?.id) || ""}>
                          <option value="" disabled>Pilih murid</option>
                          {murid.filter((x) => x.id !== m.id).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
                        </select>
                        <Kirim konfirmasi={`Gabungkan "${m.nama}" ke murid yang dipilih? Nama "${m.nama}" akan hilang.`} className="btn btn-sun !px-4">Gabungkan</Kirim>
                      </div>
                    </form>
                  )}
                  <details className="rounded-2xl bg-white p-3">
                    <summary className="cursor-pointer font-black text-[#b42318]">Hapus murid</summary>
                    <div id={`hapus-${m.id}`} className="mt-3 space-y-3">
                      <form action={arsipMuridAction} className="space-y-1"><input type="hidden" name="id" value={m.id} />
                        <Kirim konfirmasi={`Arsipkan ${m.nama}? Orang tuanya tidak bisa masuk sampai diaktifkan lagi.`} className="btn btn-sun w-full">Anak keluar: arsipkan</Kirim>
                        <p className="text-sm font-semibold text-muted">Riwayat tetap tersimpan dan bisa diaktifkan lagi.</p></form>
                      <form action={hapusMuridAction} className="space-y-1"><input type="hidden" name="id" value={m.id} />
                        <Kirim konfirmasi={`Hapus ${m.nama} permanen? Data tidak bisa dikembalikan.`} className="btn btn-warn w-full">Salah input: hapus permanen</Kirim>
                        <p className="text-sm font-semibold text-muted">Hanya bisa bila belum ada absen, nilai, atau pembayaran.</p></form>
                    </div>
                  </details>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {arsip.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer font-black">Arsip ({arsip.length} anak keluar)</summary>
          <ul className="mt-2 divide-y divide-line">
            {arsip.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                <span className="font-bold">{m.nama}</span>
                <form action={pulihkanMuridAction}><input type="hidden" name="id" value={m.id} /><Kirim className="btn btn-sm btn-soft">Aktifkan lagi</Kirim></form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
