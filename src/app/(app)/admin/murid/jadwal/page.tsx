import { notFound } from "next/navigation";
import { jadwalMuridAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { jadwalMurid, listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, HARI, Title, type SP } from "@/components/ui";

export default async function JadwalMurid({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const anak = (await listMurid(db, u)).find((m) => m.id === Number(sp.anak));
  if (!anak) notFound();
  const { khusus, jadwal } = await jadwalMurid(db, u, anak.id);
  // Satu baris per hari; hari yang punya dua jam les mendapat dua baris. Hari kosong ditawari jam yang sama dengan hari lain.
  const contoh = jadwal[0] ?? { jamMulai: "08:00", jamSelesai: "09:00" };
  const baris = HARI.slice(1).flatMap((nama, i) => {
    const ada = jadwal.filter((j) => j.hari === i + 1);
    return (ada.length ? ada : [contoh]).map((j) => ({ nama, hari: i + 1, pilih: ada.length > 0, mulai: j.jamMulai, selesai: j.jamSelesai }));
  });
  return (
    <>
      <Title back="/admin/murid" ikon="kalender">Jadwal {anak.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <p className="card p-4 text-sm font-bold">
        {khusus ? "Anak ini punya jadwal sendiri, tidak ikut jadwal sesi."
          : jadwal.length ? "Sekarang ikut jadwal sesi. Ubah lalu simpan untuk membuat jadwal khusus anak ini."
            : "Belum ada jadwal. Centang hari lesnya, isi jamnya, lalu simpan."}
      </p>
      <form key={JSON.stringify(baris)} action={jadwalMuridAction} className="card space-y-3 p-4">
        <input type="hidden" name="id" value={anak.id} />
        <ul className="divide-y divide-line">
          {baris.map((b, i) => (
            <li key={i} className="flex flex-wrap items-center py-2">
              <input type="hidden" name={`hari_${i}`} value={b.hari} />
              <input id={`pilih-${i}`} type="checkbox" name="pilih" value={i} defaultChecked={b.pilih} className="peer h-6 w-6 accent-primary" />
              <label htmlFor={`pilih-${i}`} className="flex min-h-11 flex-1 cursor-pointer items-center pl-2 font-black">{b.nama}</label>
              <span className="hidden w-full items-center gap-2 pb-1 peer-checked:flex">
                <input type="time" name={`mulai_${i}`} defaultValue={b.mulai} aria-label={`Jam mulai ${b.nama}`} className="input min-w-0 flex-1 !px-3" />
                <span aria-hidden>-</span>
                <input type="time" name={`selesai_${i}`} defaultValue={b.selesai} aria-label={`Jam selesai ${b.nama}`} className="input min-w-0 flex-1 !px-3" />
              </span>
            </li>
          ))}
        </ul>
        <Kirim name="aksi" value="simpan" className="btn w-full">Simpan jadwal</Kirim>
        {khusus && <Kirim name="aksi" value="ikutSesi" formNoValidate konfirmasi={`Hapus jadwal khusus ${anak.nama} dan ikut jadwal sesi lagi?`} className="btn btn-soft w-full">Ikut jadwal sesi lagi</Kirim>}
      </form>
    </>
  );
}
