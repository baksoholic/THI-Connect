import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain",
};

export async function GET(
  _req: Request,
  { params }: { params: { filename: string } }
) {
  try {
    const rawName = decodeURIComponent(params.filename || "");
    const safeName = path.basename(rawName);
    if (!safeName) {
      return NextResponse.json({ message: "Nama berkas tidak valid." }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), "public", "uploads", safeName);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ message: "Berkas tidak ditemukan." }, { status: 404 });
    }

    const fileBuffer = await fs.promises.readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(safeName)}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal membaca berkas.", error: error.message },
      { status: 500 }
    );
  }
}
