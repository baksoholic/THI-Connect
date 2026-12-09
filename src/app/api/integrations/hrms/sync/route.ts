import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pullSyncFromHrmsApi } from "@/lib/hrmsSync";
import { SessionUser } from "@/types";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const [logs, hrmsUsersCount, hrmsUnitsCount] = await Promise.all([
      prisma.hrmsSyncLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.user.count({ where: { source: "HRMS" } }),
      prisma.unit.count({ where: { source: "HRMS" } }),
    ]);

    return NextResponse.json({
      logs,
      stats: {
        hrmsUsersCount,
        hrmsUnitsCount,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat riwayat sinkronisasi HRMS.", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Hanya Superadmin yang dapat memicu sinkronisasi HRMS." },
      { status: 403 }
    );
  }

  try {
    const result = await pullSyncFromHrmsApi();
    return NextResponse.json({
      success: result.status !== "FAILED",
      message:
        result.status === "FAILED"
          ? "Sinkronisasi gagal. Periksa HRMS API URL dan API Key."
          : `Sinkronisasi selesai (${result.savedRecords}/${result.totalRecords} data berhasil diperbarui).`,
      result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Gagal menarik data dari HRMS." },
      { status: 400 }
    );
  }
}
