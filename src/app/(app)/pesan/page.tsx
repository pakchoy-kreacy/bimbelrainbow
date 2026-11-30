import { getDb } from "@/db";
import { listMurid, whatsappTutorUntukMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Pilih, Title, type SP } from "@/components/ui";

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
      <p className="text-muted">Pesan dikirim lewat WhatsApp.</p>
      {tutor.length === 0 && <p className="card p-4 text-muted">Belum ada tutor untuk anak ini.</p>}
      {tutor.map((t) => (
        <a key={t.url} href={t.url} target="_blank" rel="noopener noreferrer" className="btn w-full">💬 Chat {t.tutor} di WhatsApp</a>
      ))}
    </>
  );
}
