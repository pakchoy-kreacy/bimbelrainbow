import { ajukanIzinAction, batalIzinAction } from "@/app/actions";
import { InputTanggal } from "@/components/input-tanggal";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { hariIni, listIzin, listMurid, sesiMurid } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Kosong, Flash, Pilih, Title, tglIndo, type SP } from "@/components/ui";

const STATUS = { menunggu: "Menunggu", disetujui: "Disetujui", ditolak: "Ditolak" } as const;
const WARNA = { menunggu: "bg-amber-100 text-amber-800", disetujui: "bg-green-100 text-green-800", ditolak: "bg-red-100 text-red-700" } as const;

export default async function Izin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const kelas = aktif ? await sesiMurid(db, u, aktif.id) : [];
  const riwayat = (await listIzin(db, u)).filter((r) => r.muridId === aktif?.id);
  return (
    <>
      <Title back="/beranda" ikon="sakit">Izin / sakit</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/izin" />
      {aktif && kelas.length === 0 && <Kosong ikon="sekolah" judul="Belum masuk sesi">Hubungi admin bimbel agar {aktif.nama} dimasukkan ke sesi.</Kosong>}
      {aktif && kelas.length > 0 && (
        <form action={ajukanIzinAction} className="card space-y-3 p-5">
          <input type="hidden" name="muridId" value={aktif.id} />
          <p className="font-bold">Pengajuan untuk {aktif.nama}</p>
          <div><label className="label" htmlFor="kelasId">Sesi</label>
            <select id="kelasId" name="kelasId" required className="input">{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>
          <div><label className="label" htmlFor="tanggal">Tanggal</label><InputTanggal id="tanggal" name="tanggal" defaultValue={hariIni()} required /></div>
          <div><label className="label" htmlFor="jenis">Jenis</label>
            <select id="jenis" name="jenis" className="input"><option value="izin">Izin</option><option value="sakit">Sakit</option></select></div>
          <div><label className="label" htmlFor="alasan">Alasan</label><textarea id="alasan" name="alasan" required rows={3} className="input" /></div>
          <Kirim className="btn w-full">Kirim pengajuan</Kirim>
        </form>
      )}
      <h2 className="font-extrabold">Riwayat pengajuan</h2>
      {riwayat.length === 0 && <Kosong ikon="catatan" judul="Belum ada pengajuan" />}
      <ul className="space-y-2">
        {riwayat.map((r) => (
          <li key={r.id} className="card flex items-center justify-between p-4">
            <div><div className="font-bold">{tglIndo(r.tanggal)} · {r.jenis}</div><div className="text-sm text-muted">{r.alasan}</div></div>
            <div className="shrink-0 space-y-1 text-right">
              <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${WARNA[r.status]}`}>{STATUS[r.status]}</span>
              {r.status === "menunggu" && (
                <form action={batalIzinAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="muridId" value={r.muridId} />
                  <Kirim konfirmasi="Batalkan pengajuan ini?" className="min-h-10 px-2 text-sm font-black text-[#b42318] underline">Batalkan</Kirim></form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
