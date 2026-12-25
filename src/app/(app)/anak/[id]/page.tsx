import { notFound } from "next/navigation";
import { koreksiCatatanAction, koreksiModulAction, koreksiNilaiAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { AccessError, perkembangan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, tglIndo, type SP } from "@/components/ui";
import { Ikon3D } from "@/components/ikon3d";
import { gayaMapel } from "@/components/mapel";

export default async function Perkembangan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const u = await requireUser("ortu", "tutor", "admin");
  const { id } = await params;
  const sp = await searchParams;
  const staf = u.role !== "ortu";
  const p = await perkembangan(getDb(), u, Number(id)).catch((e) => {
    if (e instanceof AccessError) return null;
    throw e;
  });
  if (!p) notFound();
  return (
    <>
      <Title back={u.role === "ortu" ? "/beranda" : u.role === "admin" ? "/admin/murid" : "/tutor"} ikon="tunas">{p.murid.nama}</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4 text-center"><div className="text-sm font-bold text-muted">Nilai terbaru</div><div className="text-3xl font-black text-primary">{p.nilai[0]?.nilai ?? "-"}</div></div>
        <div className="card p-4 text-center"><div className="text-sm font-bold text-muted">Hadir bulan ini</div><div className="text-3xl font-black text-primary">{p.kehadiranBulanIni === null ? "-" : `${p.kehadiranBulanIni}%`}</div></div>
      </div>

      {p.mapel.length === 0 && <p className="card p-4 font-semibold text-muted">Level belum diatur. Guru atau admin akan mengisinya.</p>}
      {p.mapel.map((m) => {
        const g = gayaMapel(m.mapel);
        const pct = m.modulTotal ? Math.round((m.modulSelesai / m.modulTotal) * 100) : 0;
        const berikut = m.modul.find((x) => !x.selesai);
        return (
          <section key={m.mapel} className="card overflow-hidden">
            <div className={`flex items-center gap-3 p-4 ${g.tile}`}>
              <Ikon3D n={g.ikon} size={40} />
              <div className="flex-1">
                <div className={`text-lg font-black ${g.teks}`}>{m.mapel}</div>
                <div className="text-sm font-bold text-ink">{m.level.nama}</div>
              </div>
              {m.layakNaik && <span className="rounded-full bg-mint px-3 py-1 text-xs font-black text-white">Siap naik level</span>}
            </div>
            <div className="space-y-3 p-4">
              <div>
                <div className="mb-1 flex justify-between text-sm font-bold"><span>Modul {m.modulSelesai} dari {m.modulTotal}</span><span>{pct}%</span></div>
                <div className="h-4 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 3)}%`, background: g.bar }} />
                </div>
              </div>
              {berikut && <p className="text-sm font-bold">Sedang dipelajari: <span className={g.teks}>{berikut.nama}</span></p>}
              <p className="text-xs font-semibold text-muted">
                Syarat naik ke {m.levelBerikut?.nama ?? "level berikutnya"}: semua modul selesai, rata-rata nilai ≥ {m.level.nilaiMin}
                {m.rataNilai !== null ? ` (sekarang ${m.rataNilai})` : ""}, hadir ≥ {m.level.hadirMin}%.
              </p>
              <details>
                <summary className="cursor-pointer text-sm font-black text-primary">{staf ? "Lihat & betulkan modul" : "Lihat semua modul"}</summary>
                <ol className="mt-2 space-y-1.5">
                  {m.modul.map((x, i) => (
                    <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-bg px-3 py-2">
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${x.selesai ? "bg-mint text-white" : "bg-line text-muted"}`}>{i + 1}</span>
                      <span className="flex-1 text-sm font-bold">{x.nama}</span>
                      {staf ? (
                        <form action={koreksiModulAction}>
                          <input type="hidden" name="muridId" value={p.murid.id} /><input type="hidden" name="modulId" value={x.id} />
                          <Kirim name="aksi" value={x.selesai ? "batal" : "selesai"} className={`btn btn-sm ${x.selesai ? "btn-warn" : "btn-soft"}`} aria-label={`${x.selesai ? "Batalkan" : "Tandai selesai"} ${x.nama}`}>{x.selesai ? "Batalkan" : "Selesai"}</Kirim>
                        </form>
                      ) : <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${x.selesai ? "bg-mint-soft text-mint" : "bg-sun-soft text-[#8a5a00]"}`}>{x.selesai ? "Selesai" : "Belum"}</span>}
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          </section>
        );
      })}

      <div className="card p-5">
        <h2 className="mb-2 font-black">Riwayat nilai</h2>
        {p.nilai.length === 0 ? <p className="font-semibold text-muted">Belum ada nilai.</p> : (
          <ul className="divide-y divide-line">
            {p.nilai.slice(0, 20).map((n) => staf ? (
              <li key={n.id}>
                <details>
                  <summary className="cursor-pointer py-2.5"><span className="min-w-0 flex-1 font-bold">{n.judul} <span className="text-sm font-semibold text-muted">· {n.level ?? "umum"} · {tglIndo(n.tanggal)}</span></span><b>{n.nilai}</b></summary>
                  <form action={koreksiNilaiAction} className="space-y-2 rounded-2xl bg-bg p-3">
                    <input type="hidden" name="id" value={n.id} /><input type="hidden" name="muridId" value={p.murid.id} />
                    <div className="flex gap-2">
                      <input name="judul" defaultValue={n.judul} aria-label="Judul tes" className="input min-w-0 flex-1" />
                      <input name="nilai" type="number" min={0} max={100} required defaultValue={n.nilai} aria-label="Nilai" className="input !w-24 text-center" />
                    </div>
                    <div className="flex gap-2">
                      <Kirim name="aksi" value="simpan" className="btn btn-sm flex-1">Simpan</Kirim>
                      <Kirim name="aksi" value="hapus" formNoValidate konfirmasi={`Hapus nilai "${n.judul}"?`} className="btn btn-sm btn-warn">Hapus</Kirim>
                    </div>
                  </form>
                </details>
              </li>
            ) : (
              <li key={n.id} className="flex justify-between gap-2 py-2">
                <span className="font-bold">{n.judul} <span className="text-sm font-semibold text-muted">· {n.level ?? "umum"} · {tglIndo(n.tanggal)}</span></span><b>{n.nilai}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card bg-sun-soft p-5">
        <h2 className="mb-1 font-black">Catatan guru</h2>
        {p.catatan.length === 0 && <p className="font-semibold text-muted">Belum ada catatan.</p>}
        <ul className="divide-y divide-[#f3dfa0]">
          {(staf ? p.catatan : p.catatan.slice(0, 1)).map((c) => (
            <li key={c.id} className="py-2">
              <p className="whitespace-pre-line font-semibold">{c.isi}</p>
              <p className="mt-1 text-sm font-bold text-muted">{c.tutor} · {tglIndo(c.tanggal)}</p>
              {staf && (u.role === "admin" || c.tutorId === u.id) && (
                <details>
                  <summary className="min-h-10 cursor-pointer text-sm font-black text-primary after:hidden">Ubah / hapus</summary>
                  <form action={koreksiCatatanAction} className="space-y-2">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="muridId" value={p.murid.id} />
                    <textarea name="isi" defaultValue={c.isi} required rows={3} aria-label="Isi catatan" className="input" />
                    <div className="flex gap-2">
                      <Kirim name="aksi" value="simpan" className="btn btn-sm flex-1">Simpan</Kirim>
                      <Kirim name="aksi" value="hapus" formNoValidate konfirmasi="Hapus catatan ini?" className="btn btn-sm btn-warn">Hapus</Kirim>
                    </div>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
