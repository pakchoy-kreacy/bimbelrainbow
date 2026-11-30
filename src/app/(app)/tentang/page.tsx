import Image from "next/image";
import { getDb } from "@/db";
import { infoCabang } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Title } from "@/components/ui";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

// Dari banner Visi & Misi Bimba Rainbow Kids Griya Bekasi Permai.
const MISI: [NamaIkon3D, string][] = [
  ["buku", "Menyelenggarakan pembelajaran yang menyenangkan dengan metode fun learning."],
  ["bintang", "Mengembangkan potensi anak secara optimal sesuai tahap perkembangannya."],
  ["tunas", "Menanamkan nilai-nilai agama, moral, dan karakter positif."],
  ["sekolah", "Menciptakan lingkungan belajar yang aman, nyaman, dan kondusif."],
  ["chat", "Menjalin kerja sama yang baik dengan orang tua dan masyarakat."],
];

export default async function Tentang() {
  const u = await requireUser();
  const c = await infoCabang(getDb(), u);
  return (
    <>
      <Title back="/profil" ikon="matahari">Tentang kami</Title>
      <section className="card overflow-hidden">
        <Image src="/brand/anak.jpg" alt="Anak-anak Bimba Rainbow Kids" width={900} height={452} className="aspect-[2/1] w-full object-cover" />
        <div className="space-y-1 p-5">
          <h2 className="text-xl font-black text-primary">{c?.nama ?? "Bimba Rainbow Kids"}</h2>
          <p className="font-bold text-muted">Belajar ceria, bermain sambil berkarya. Metode fun learning.</p>
          {c?.alamat && <p className="text-sm font-semibold text-muted">{c.alamat}</p>}
        </div>
      </section>
      <section className="card space-y-2 bg-pink-soft p-5">
        <h2 className="text-lg font-black text-pink">Visi</h2>
        <p className="text-lg font-bold leading-snug">Menjadi lembaga pendidikan anak usia dini yang unggul, kreatif, dan berkarakter untuk mencetak generasi cerdas, mandiri, serta berakhlak mulia.</p>
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-black text-mint">Misi</h2>
        <ul className="space-y-3">
          {MISI.map(([i, t]) => (
            <li key={t} className="flex items-start gap-3"><Ikon3D n={i} size={32} className="shrink-0" /><span className="pt-1 font-semibold">{t}</span></li>
          ))}
        </ul>
      </section>
      <p className="pb-2 text-center font-black text-primary">Bersama Rainbow Kids, masa depan anak lebih cerah.</p>
    </>
  );
}
