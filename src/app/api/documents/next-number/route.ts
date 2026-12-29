import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  findSuratKeluarType,
  formatSuratKeluarNumber,
  toRomanMonth,
} from "@/lib/documentCatalog";

/**
 * GET /api/documents/next-number?letterCode=03&date=2026-09-15
 * Menghitung preview nomor surat keluar berikutnya berdasarkan kode_jenis + tahun
 */
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const letterCodeParam = searchParams.get("letterCode") || "01";
  const dateParam = searchParams.get("date") || new Date().toISOString().slice(0, 10);

  const letterType = findSuratKeluarType(letterCodeParam);
  if (!letterType) {
    return NextResponse.json(
      { message: "Kode jenis surat keluar tidak valid (01-19)." },
      { status: 400 }
    );
  }

  const parsedDate = new Date(dateParam);
  const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const year = validDate.getFullYear();

  try {
    const counter = await prisma.letterSequenceCounter.findUnique({
      where: {
        letterCode_year: {
          letterCode: letterType.code,
          year,
        },
      },
    });

    // Fallback: juga cek dokumen existing dengan letterTypeCode & documentYear yang sama
    // agar tidak tabrakan jika ada counter lama / seed manual
    const maxDocAgg = await prisma.document.aggregate({
      where: {
        letterTypeCode: letterType.code,
        documentYear: year,
        numberingMode: "AUTO",
      },
      _max: { sequenceNumber: true },
    });

    const lastSeq = Math.max(counter?.lastSeq || 0, maxDocAgg._max?.sequenceNumber || 0);
    let nextSeq = lastSeq + 1;
    let previewNumber = formatSuratKeluarNumber({
      letterCode: letterType.code,
      sequenceNumber: nextSeq,
      abbr: letterType.abbr,
      date: validDate,
    });

    // Pastikan tidak menabrak dokumen yang kebetulan diinput manual dengan nomor sama
    let guard = 0;
    while (guard < 50) {
      const collision = await prisma.document.findUnique({
        where: { documentNumber: previewNumber },
        select: { id: true },
      });
      if (!collision) break;
      nextSeq += 1;
      previewNumber = formatSuratKeluarNumber({
        letterCode: letterType.code,
        sequenceNumber: nextSeq,
        abbr: letterType.abbr,
        date: validDate,
      });
      guard += 1;
    }

    return NextResponse.json({
      letterCode: letterType.code,
      abbr: letterType.abbr,
      label: letterType.label,
      year,
      romanMonth: toRomanMonth(validDate),
      lastSeq,
      nextSeq,
      previewNumber,
    });
  } catch (error: any) {
    console.error("Error GET /api/documents/next-number:", error);
    return NextResponse.json(
      { message: "Gagal menghitung nomor surat berikutnya.", error: error.message },
      { status: 500 }
    );
  }
}
