import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getUser } from "@/lib/session";

/** Token unggah langsung HP -> Vercel Blob untuk video galeri (melewati batas 4,5 MB server). Hanya guru & admin. */
export async function POST(req: Request) {
  const u = await getUser();
  if (!u || u.intip || (u.role !== "tutor" && u.role !== "admin")) return new Response("Forbidden", { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return new Response("Penyimpanan video belum aktif", { status: 503 });
  const body = (await req.json()) as HandleUploadBody;
  try {
    const hasil = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(`galeri/cabang-${u.cabangId}/`)) throw new Error("Lokasi berkas tidak valid.");
        return {
          allowedContentTypes: ["video/mp4", "video/quicktime", "video/webm", "video/3gpp"],
          maximumSizeInBytes: 60 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(hasil);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
