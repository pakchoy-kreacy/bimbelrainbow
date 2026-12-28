const TIPE_WEB = ["image/jpeg", "image/png", "image/webp"];

/** Perkecil foto di HP sebelum dikirim, agar unggahan cepat dan di bawah batas server. Bila gagal, file asli dikembalikan. */
export async function kecilkan(file: File, sisi = 1600, mutu = 0.8): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const didukung = TIPE_WEB.includes(file.type); // format lain (mis. HEIC iPhone) selalu diubah ke JPEG
  if (didukung && file.size < 350 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const skala = Math.min(1, sisi / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", mutu));
    if (!blob || (didukung && blob.size >= file.size)) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
