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
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (q.length < 2) {
    return NextResponse.json({ documents: [], indicators: [], units: [], users: [] });
  }

  try {
    // 1. Documents (RBAC scoped)
    const docWhere: any = {
      AND: [
        {
          OR: [
            { title: { contains: q } },
            { description: { contains: q } },
            { documentNumber: { contains: q } },
          ],
        },
      ],
    };

    if (user.role === "STAFF_TU") {
      docWhere.AND.push({
        OR: [
          { isPublic: true },
          {
            AND: [
              { scope: "INTERNAL_UNIT" },
              ...(user.unitId ? [{ unitId: user.unitId }] : [{ uploaderId: user.id }]),
            ],
          },
        ],
      });
    } else if (user.role === "KEPALA_UNIT" || user.role === "KEPALA_BIDANG") {
      docWhere.AND.push({
        OR: [
          { isPublic: true },
          { uploaderId: user.id },
          { accesses: { some: { userId: user.id } } },
          ...(user.role === "KEPALA_BIDANG"
            ? [{ approvalSteps: { some: { approverRole: "KEPALA_BIDANG" } } }]
            : []),
        ],
      });
    } else if (user.role === "YAYASAN") {
      docWhere.AND.push({ OR: [{ scope: "YAYASAN" }, { isPublic: true }] });
    } else if (user.role !== "SUPERADMIN") {
      docWhere.AND.push({
        OR: [
          { isPublic: true },
          { uploaderId: user.id },
          { accesses: { some: { userId: user.id } } },
        ],
      });
    }

    const documents = await prisma.document.findMany({
      where: docWhere,
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        documentNumber: true,
        title: true,
        category: true,
        status: true,
        unit: { select: { name: true, code: true } },
      },
    });

    // 2. KPI Indicators (hidden for STAFF_TU)
    let indicators: any[] = [];
    if (user.role !== "STAFF_TU") {
      const kpiWhere: any = {
        isActive: true,
        AND: [
          {
            OR: [{ code: { contains: q } }, { name: { contains: q } }],
          },
        ],
      };
      if (user.role === "KEPALA_UNIT" && user.unitId) {
        kpiWhere.unitId = user.unitId;
      } else if (user.role === "KEPALA_BIDANG" && user.unitId) {
        kpiWhere.AND.push({ OR: [{ bidangId: user.unitId }, { unitId: user.unitId }] });
      } else if (user.role === "PIC_KPI") {
        kpiWhere.picId = user.id;
      }

      indicators = await prisma.kpiIndicator.findMany({
        where: kpiWhere,
        take: 5,
        select: {
          id: true,
          code: true,
          name: true,
          unit: { select: { name: true } },
        },
      });
    }

    // 3. Units
    const units = await prisma.unit.findMany({
      where: {
        isActive: true,
        OR: [{ name: { contains: q } }, { code: { contains: q } }],
      },
      take: 5,
      select: { id: true, code: true, name: true, category: true },
    });

    // 4. Users (Superadmin only)
    const users =
      user.role === "SUPERADMIN"
        ? await prisma.user.findMany({
            where: {
              OR: [{ name: { contains: q } }, { email: { contains: q } }],
            },
            take: 5,
            select: { id: true, name: true, email: true, role: { select: { name: true } } },
          })
        : [];

    return NextResponse.json({ documents, indicators, units, users });
  } catch (error: any) {
    console.error("Global search error:", error);
    return NextResponse.json({ message: "Gagal melakukan pencarian." }, { status: 500 });
  }
}
