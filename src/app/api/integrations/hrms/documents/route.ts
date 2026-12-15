import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyHrmsRequest } from "@/lib/hrmsSync";

/**
 * Outbound REST API untuk aplikasi HRMS (MongoDB):
 * Memungkinkan HRMS mengambil daftar dokumen/surat terkait pegawai atau unit tertentu.
 * Endpoint: GET /api/integrations/hrms/documents?email=...&externalId=...&unitCode=...
 * Headers: x-api-key: <HRMS_API_KEY / HRMS_WEBHOOK_SECRET>
 */
export async function GET(req: Request) {
  const authCheck = await verifyHrmsRequest(req.headers);
  if (!authCheck.valid) {
    return NextResponse.json(
      { message: authCheck.reason || "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email")?.toLowerCase().trim();
    const externalId = searchParams.get("externalId")?.trim();
    const nip = searchParams.get("nip")?.trim();
    const unitCode = searchParams.get("unitCode")?.toUpperCase().trim();

    const whereClause: any = {};

    if (email || externalId || nip) {
      const targetUser = await prisma.user.findFirst({
        where: {
          OR: [
            ...(email ? [{ email }] : []),
            ...(externalId ? [{ externalId }] : []),
            ...(nip ? [{ nip }] : []),
          ],
        },
      });

      if (!targetUser) {
        return NextResponse.json({ data: [], total: 0 });
      }

      whereClause.OR = [
        { isPublic: true },
        { uploaderId: targetUser.id },
        { accesses: { some: { userId: targetUser.id } } },
      ];
    } else if (unitCode) {
      whereClause.unit = { code: unitCode };
    }

    const documents = await prisma.document.findMany({
      where: whereClause,
      select: {
        id: true,
        documentNumber: true,
        title: true,
        category: true,
        storedFilename: true,
        gdriveWebViewLink: true,
        gdriveDownloadLink: true,
        status: true,
        createdAt: true,
        approvedAt: true,
        unit: { select: { code: true, name: true, externalId: true } },
        uploader: { select: { name: true, email: true, externalId: true, nip: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    await prisma.hrmsSyncLog.create({
      data: {
        direction: "API_QUERY",
        eventType: "documents.read",
        status: "SUCCESS",
        recordsTotal: documents.length,
        recordsSaved: documents.length,
        message: `HRMS mengambil ${documents.length} dokumen (${email || externalId || nip || unitCode || "all"})`,
      },
    });

    return NextResponse.json({
      total: documents.length,
      data: documents,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal mengambil data dokumen untuk HRMS.", error: error.message },
      { status: 500 }
    );
  }
}
