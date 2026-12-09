import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyHrmsRequest } from "@/lib/hrmsSync";

/**
 * Endpoint REST API bagi HRMS untuk membaca data Unit & Pengguna yang terdaftar di DMS
 * (Mendukung sinkronisasi dua arah).
 */
export async function GET(req: Request) {
  const authCheck = await verifyHrmsRequest(req.headers);
  if (!authCheck.valid) {
    return NextResponse.json(
      { success: false, message: authCheck.reason || "Unauthorized" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";

  try {
    const responseData: Record<string, any> = {};

    if (type === "all" || type === "units") {
      responseData.units = await prisma.unit.findMany({
        select: {
          id: true,
          externalId: true,
          code: true,
          name: true,
          category: true,
          source: true,
          syncedAt: true,
        },
        orderBy: { code: "asc" },
      });
    }

    if (type === "all" || type === "users") {
      responseData.users = await prisma.user.findMany({
        select: {
          id: true,
          externalId: true,
          nip: true,
          name: true,
          email: true,
          position: true,
          isActive: true,
          source: true,
          syncedAt: true,
          role: { select: { name: true } },
          unit: { select: { id: true, externalId: true, code: true, name: true } },
        },
        orderBy: { name: "asc" },
      });
    }

    return NextResponse.json({
      success: true,
      ...responseData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data.", error: error.message },
      { status: 500 }
    );
  }
}
