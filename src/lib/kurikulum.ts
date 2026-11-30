/**
 * Kurikulum Bimba Rainbow Kids, disalin dari catatan tulisan tangan pemilik (Baca, Tulis, Hitung).
 * Dipasang lewat tombol "Pasang kurikulum Bimba" di menu Kelas & level; setelah itu tetap bisa diubah admin.
 * Nama modul ditulis sesuai catatan; keterangan dalam kurung disertakan agar guru mudah mengenali.
 */
export type LevelKurikulum = { mapel: string; nama: string; modul: string[] };

export const KURIKULUM_BIMBA: LevelKurikulum[] = [
  {
    mapel: "Baca", nama: "Baca Lv 1", modul: [
      "Pra baca (A-Z)", "1 Ark (huruf kembar)", "A1 (huruf kembar)", "1A", "1 Brk (4 huruf)", "A2 (4 huruf)",
      "1B (4 huruf)", "1 Crk (5 huruf)", "B1 (5 huruf)", "1C", "2A", "B2 (6 huruf + Tg)", "2 Ark (6 huruf / tulis)", "Ujian",
    ],
  },
  {
    mapel: "Baca", nama: "Baca Lv 2", modul: [
      "B. 2 Brk", "B3 (Tg) gambar", "2 Crk (Tg)", "B4 (Tg)", "2C", "Paragraf Ark", "Paragraf A-1", "Paragraf 1",
    ],
  },
  {
    mapel: "Baca", nama: "Baca Lv 3", modul: [
      "3 Ark", "C1", "3A", "3 Brk", "C2", "2 Crk", "3B", "3 Crk", "Ck", "3C",
      "Paragraf B", "Paragraf B (lanjutan)", "Paragraf 2", "B3 Drk", "Pancasila",
    ],
  },
  {
    mapel: "Tulis", nama: "Pra tulis", modul: [
      "1A", "1B", "1C", "2A", "2B", "Dikte 4 huruf", "Dikte 5 huruf", "Tulis 2C", "3A", "3B", "3C", "3D", "Aksara sambung", "M.t 3E",
    ],
  },
  {
    mapel: "Tulis", nama: "Tulis Lv 1", modul: [
      "A1 (garis lurus, lengkung, dll)", "A2 (tulis A-Z)", "A3 (tulis huruf depan)", "A4 (tulis 4 huruf A-Z)", "B1 (5 huruf)",
      "B2 (dikte 4 huruf)", "B2-1 (dikte)", "B3 (kalimat, dikte 5 huruf)", "B4 (kalimat acak)", "B5 (melengkapi kalimat)",
      "C1 (melengkapi kalimat)", "C2 (latihan menulis kalimat imbuhan)", "C3 (menulis kalimat imbuhan kapital)", "C4 (melengkapi kalimat)",
    ],
  },
  {
    mapel: "Hitung", nama: "Hitung Lv 1", modul: ["1 Ark", "A1", "1A", "1 Brk", "A2", "1B (MTM Lv 1)", "1 Crk", "A3", "1C"],
  },
  {
    mapel: "Hitung", nama: "Hitung Lv 2", modul: ["2 Ark", "B1", "2A", "2 Brk", "B2", "2B", "2 Crk", "2 Drk", "MTM Lv 2"],
  },
  {
    mapel: "Hitung", nama: "Hitung Lv 3", modul: ["2E", "2F", "C1", "2B", "2G", "3A", "C2", "3B", "MTM Lv 3"],
  },
  {
    mapel: "Hitung", nama: "Hitung Lv 4", modul: ["3A", "3B", "3C", "3D", "3E", "3F", "3G"],
  },
];

export const MAPEL_UTAMA = ["Baca", "Tulis", "Hitung"] as const;
