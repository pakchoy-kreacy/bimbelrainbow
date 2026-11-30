import { getDb } from "@/db";
import { listMurid, whatsappTutorUntukMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Pilih, Title, type SP } from "@/components/ui";
import { Ikon } from "@/components/icons";

export default async function Pesan({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = anak.find((a) => a.id === Number(sp.anak)) ?? anak[0];
  const tutor = aktif ? await whatsappTutorUntukMurid(db, u, aktif.id) : [];
  return (
    <>
      <Title back="/beranda">Pesan ke Tutor</Title>
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/pesan" />
      <p className="font-semibold text-muted">Pesan dikirim lewat WhatsApp.</p>
      {tutor.length === 0 && <p className="card p-4 font-semibold text-muted">Anak ini belum masuk kelas. Hubungi admin bimbel.</p>}
      {tutor.map((t) => t.url ? (
        <a key={t.tutor} href={t.url} target="_blank" rel="noopener noreferrer" className="btn w-full !bg-[#1f9d55] hover:!bg-[#178046]">
          <Ikon n="chat" /> Chat {t.tutor} di WhatsApp
        </a>
      ) : (
        <p key={t.tutor} className="card p-4 font-semibold text-muted">{t.tutor} belum punya nomor WhatsApp. Minta admin menambahkannya.</p>
      ))}
    </>
  );
}
