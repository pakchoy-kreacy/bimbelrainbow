import { getDb } from "@/db";
import { infoCabang, listMurid, whatsappTutorUntukMurid } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Pilih, Title, type SP } from "@/components/ui";
import { Ikon } from "@/components/icons";

export default async function Pesan({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const tutor = aktif ? await whatsappTutorUntukMurid(db, u, aktif.id) : [];
  const wa = (await infoCabang(db, u))?.whatsapp;
  const waAdmin = wa ? `https://wa.me/${wa.replace(/\D/g, "").replace(/^0/, "62")}?text=${encodeURIComponent(`Halo admin Rainbow Kids, saya orang tua ${aktif?.nama ?? ""}. `)}` : null;
  return (
    <>
      <Title back="/beranda" ikon="chat">Pesan ke tutor</Title>
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/pesan" />
      <p className="font-semibold text-muted">Pesan dikirim lewat WhatsApp.</p>
      {tutor.length === 0 && <p className="card p-4 font-semibold text-muted">Anak ini belum masuk sesi. Hubungi admin bimbel.</p>}
      {tutor.map((t) => t.url ? (
        <a key={t.tutor} href={t.url} target="_blank" rel="noopener noreferrer" className="btn w-full !bg-[#1f9d55] hover:!bg-[#178046]">
          <Ikon n="chat" /> Chat {t.tutor} di WhatsApp
        </a>
      ) : (
        <p key={t.tutor} className="card p-4 font-semibold text-muted">Nomor WhatsApp {t.tutor} belum tersedia.{waAdmin ? " Titip pesan lewat admin di bawah ini." : " Hubungi admin bimbel."}</p>
      ))}
      {waAdmin && <a href={waAdmin} target="_blank" rel="noopener noreferrer" className="btn btn-soft w-full"><Ikon n="chat" /> Chat admin di WhatsApp</a>}
    </>
  );
}
