"use client";
import { useState } from "react";

/** Masuk orang tua tanpa mengetik: pilih kelas, lalu pilih nama anak. */
export function PilihAnak({ data }: { data: { kelas: string; anak: { id: number; nama: string }[] }[] }) {
  const [kelas, setKelas] = useState(data.length === 1 ? data[0].kelas : "");
  const anak = data.find((d) => d.kelas === kelas)?.anak ?? [];
  return (
    <>
      <div>
        <label className="label" htmlFor="kelas">Sesi</label>
        <select id="kelas" value={kelas} onChange={(e) => setKelas(e.target.value)} className="input" required>
          <option value="" disabled>Pilih sesi</option>
          {data.map((d) => <option key={d.kelas} value={d.kelas}>{d.kelas}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="nama">Nama anak</label>
        <select key={kelas} id="nama" name="anak" defaultValue="" className="input" required disabled={!kelas}>
          <option value="" disabled>{kelas ? "Pilih nama anak" : "Pilih sesi dulu"}</option>
          {anak.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
        </select>
      </div>
    </>
  );
}
