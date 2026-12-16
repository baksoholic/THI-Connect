import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat melihat log aktivitas sistem." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const action = searchParams.get("action") || "";
  const entityType = searchParams.get("entityType") || "";
  const search = (searchParams.get("search") || "").trim();
  const limit = Math.min(Number(searchParams.get("limit")) || 100, 300);

  try {
    const where: any = {};
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (search) {
      where.OR = [
        { details: { contains: search } },
        { action: { contains: search } },
        { entityType: { contains: search } },
        { entityId: { contains: search } },
      ];
    }

    const [auditLogs, hrmsLogs, allActions, allEntities] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.hrmsSyncLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.auditLog.findMany({
        distinct: ["action"],
        select: { action: true },
        orderBy: { action: "asc" },
      }),
      prisma.auditLog.findMany({
        distinct: ["entityType"],
        select: { entityType: true },
        orderBy: { entityType: "asc" },
      }),
    ]);

    const userIds = Array.from(
      new Set(auditLogs.map((l) => l.userId).filter((id): id is string => Boolean(id)))
    );
    const users =
      userIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true, email: true, role: { select: { name: true } } },
          })
        : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const enrichedAuditLogs = auditLogs.map((log) => ({
      ...log,
      user: log.userId ? userMap.get(log.userId) || null : null,
    }));

    return NextResponse.json({
      auditLogs: enrichedAuditLogs,
      hrmsLogs,
      actions: allActions.map((a) => a.action),
      entityTypes: allEntities.map((e) => e.entityType),
    });
  } catch (error: any) {
    console.error("Error GET /api/logs:", error);
    return NextResponse.json(
      { message: "Gagal memuat log aktivitas sistem.", error: error.message },
      { status: 500 }
    );
  }
}
