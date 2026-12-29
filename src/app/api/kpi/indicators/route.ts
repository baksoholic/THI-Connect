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
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul KPI." },
      { status: 403 }
    );
  }
  const { searchParams } = new URL(req.url);
  const periodId = searchParams.get("periodId") || "";
  const bidangId = searchParams.get("bidangId") || "";
  const unitId = searchParams.get("unitId") || "";
  const perspectiveId = searchParams.get("perspectiveId") || "";
  const categoryId = searchParams.get("categoryId") || "";
  const search = searchParams.get("search") || "";

  try {
    const where: any = {};

    if (periodId) {
      where.periodId = periodId;
    } else {
      const activePeriod = await prisma.academicPeriod.findFirst({ where: { isActive: true } });
      if (activePeriod) where.periodId = activePeriod.id;
    }

    if (bidangId) where.bidangId = bidangId;
    if (unitId) where.unitId = unitId;
    if (perspectiveId) where.perspectiveId = perspectiveId;
    if (categoryId) where.categoryId = categoryId;

    const andClauses: any[] = [];

    if (search) {
      andClauses.push({
        OR: [
          { code: { contains: search } },
          { name: { contains: search } },
          { description: { contains: search } },
        ],
      });
    }

    // RBAC Isolation
    if (user.role === "KEPALA_UNIT" && user.unitId) {
      where.unitId = user.unitId;
    } else if (user.role === "KEPALA_BIDANG" && user.unitId) {
      andClauses.push({
        OR: [{ bidangId: user.unitId }, { unitId: user.unitId }],
      });
    } else if (user.role === "PIC_KPI") {
      where.picId = user.id;
    }

    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    const indicators = await prisma.kpiIndicator.findMany({
      where,
      include: {
        period: true,
        perspective: true,
        category: true,
        bidang: { select: { id: true, code: true, name: true } },
        unit: { select: { id: true, code: true, name: true } },
        pic: { select: { id: true, name: true, email: true } },
        realizations: {
          orderBy: { quarter: "asc" },
          include: {
            histories: {
              orderBy: { createdAt: "desc" },
              take: 5,
              include: { user: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: [{ code: "asc" }],
    });

    const totalWeight = indicators
      .filter((i) => i.isActive)
      .reduce((acc, i) => acc + (i.weight || 0), 0);

    return NextResponse.json({
      data: indicators,
      totalWeight: Math.round(totalWeight * 100) / 100,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat Master Data KPI.", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul KPI." },
      { status: 403 }
    );
  }

  if (!["SUPERADMIN", "KEPALA_BIDANG", "KEPALA_UNIT"].includes(user.role)) {
    return NextResponse.json(
      { message: "Anda tidak memiliki izin untuk menambahkan indikator KPI." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    // Mode 1: Duplikasi KPI dari periode sebelumnya
    if (body.action === "DUPLICATE_FROM_PERIOD") {
      if (user.role !== "SUPERADMIN") {
        return NextResponse.json({ message: "Hanya Superadmin yang dapat menduplikasi KPI antarperiode." }, { status: 403 });
      }
      const { sourcePeriodId, targetPeriodId } = body;
      if (!sourcePeriodId || !targetPeriodId || sourcePeriodId === targetPeriodId) {
        return NextResponse.json({ message: "Periode sumber dan tujuan harus valid dan berbeda." }, { status: 400 });
      }

      const sourceIndicators = await prisma.kpiIndicator.findMany({
        where: { periodId: sourcePeriodId, isActive: true },
      });

      let duplicatedCount = 0;
      for (const item of sourceIndicators) {
        await prisma.kpiIndicator.upsert({
          where: { code_periodId: { code: item.code, periodId: targetPeriodId } },
          update: {},
          create: {
            code: item.code,
            name: item.name,
            description: item.description,
            periodId: targetPeriodId,
            perspectiveId: item.perspectiveId,
            categoryId: item.categoryId,
            bidangId: item.bidangId,
            unitId: item.unitId,
            picId: item.picId,
            measurementUnit: item.measurementUnit,
            annualTarget: item.annualTarget,
            q1Target: item.q1Target,
            q2Target: item.q2Target,
            q3Target: item.q3Target,
            q4Target: item.q4Target,
            weight: item.weight,
            indicatorType: item.indicatorType,
            direction: item.direction,
            calculationMethod: item.calculationMethod,
            dataSource: item.dataSource,
            strategicLevel: item.strategicLevel,
            isActive: true,
          },
        });
        duplicatedCount++;
      }

      return NextResponse.json({
        message: `Berhasil menduplikasi ${duplicatedCount} indikator KPI ke periode baru.`,
        duplicatedCount,
      });
    }

    // Mode 2: Bulk Import dari Excel (Hanya Superadmin)
    if (body.action === "BULK_IMPORT" && Array.isArray(body.items)) {
      if (user.role !== "SUPERADMIN") {
        return NextResponse.json(
          { message: "Hanya Superadmin yang dapat melakukan impor massal indikator KPI." },
          { status: 403 }
        );
      }
      const { periodId, items } = body;
      const [perspectives, units] = await Promise.all([
        prisma.strategicPerspective.findMany(),
        prisma.unit.findMany(),
      ]);
      const defaultPersp = perspectives[0];
      const perspByCode = new Map(perspectives.map((p) => [p.code.toUpperCase(), p.id]));
      const perspByName = new Map(perspectives.map((p) => [p.name.toUpperCase(), p.id]));
      const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u.id]));

      let imported = 0;
      for (const row of items) {
        const code = String(row.code || row["Kode KPI"] || "").trim();
        const name = String(row.name || row["Nama Indikator"] || "").trim();
        if (!code || !name || !defaultPersp) continue;

        const rawPersp = String(row.perspective || row["Perspektif"] || "").toUpperCase().trim();
        const perspectiveId =
          perspByCode.get(rawPersp) || perspByName.get(rawPersp) || defaultPersp.id;
        const rawUnit = String(row.unitCode || row["Kode Unit"] || "").toUpperCase().trim();
        const unitId = unitByCode.get(rawUnit) || null;
        const annualTarget = Number(row.annualTarget ?? row["Target Tahunan"] ?? 100) || 100;

        await prisma.kpiIndicator.upsert({
          where: { code_periodId: { code, periodId } },
          update: {
            name,
            description: String(row.description || row["Deskripsi"] || ""),
            annualTarget,
            q1Target: Number(row.q1Target ?? row["Target Q1"] ?? annualTarget) || annualTarget,
            q2Target: Number(row.q2Target ?? row["Target Q2"] ?? annualTarget) || annualTarget,
            q3Target: Number(row.q3Target ?? row["Target Q3"] ?? annualTarget) || annualTarget,
            q4Target: Number(row.q4Target ?? row["Target Q4"] ?? annualTarget) || annualTarget,
            weight: Number(row.weight ?? row["Bobot"] ?? 10) || 10,
            measurementUnit: String(row.measurementUnit || row["Satuan"] || "%"),
            indicatorType: String(row.indicatorType || row["Jenis"] || "HIGHER_IS_BETTER"),
          },
          create: {
            code,
            name,
            description: String(row.description || row["Deskripsi"] || ""),
            periodId,
            perspectiveId,
            unitId,
            annualTarget,
            q1Target: Number(row.q1Target ?? row["Target Q1"] ?? annualTarget) || annualTarget,
            q2Target: Number(row.q2Target ?? row["Target Q2"] ?? annualTarget) || annualTarget,
            q3Target: Number(row.q3Target ?? row["Target Q3"] ?? annualTarget) || annualTarget,
            q4Target: Number(row.q4Target ?? row["Target Q4"] ?? annualTarget) || annualTarget,
            weight: Number(row.weight ?? row["Bobot"] ?? 10) || 10,
            measurementUnit: String(row.measurementUnit || row["Satuan"] || "%"),
            indicatorType: String(row.indicatorType || row["Jenis"] || "HIGHER_IS_BETTER"),
          },
        });
        imported++;
      }

      return NextResponse.json({
        message: `Berhasil mengimpor ${imported} indikator KPI dari Excel.`,
        imported,
      });
    }

    // Mode 3: Create Single Indicator
    const {
      code,
      name,
      description,
      periodId,
      perspectiveId,
      categoryId,
      bidangId,
      unitId,
      picId,
      measurementUnit,
      annualTarget,
      q1Target,
      q2Target,
      q3Target,
      q4Target,
      weight,
      indicatorType,
      direction,
      calculationMethod,
      dataSource,
      strategicLevel,
    } = body;

    if (!code || !name || !periodId || !perspectiveId) {
      return NextResponse.json(
        { message: "Kode KPI, Nama Indikator, Periode, dan Perspektif Strategis wajib diisi." },
        { status: 400 }
      );
    }

    const resolvedBidangId =
      user.role === "SUPERADMIN"
        ? bidangId || null
        : user.role === "KEPALA_BIDANG"
        ? user.unitId || null
        : bidangId || null;

    const resolvedUnitId =
      user.role === "SUPERADMIN"
        ? unitId || null
        : user.role === "KEPALA_UNIT"
        ? user.unitId || null
        : user.role === "KEPALA_BIDANG"
        ? unitId || user.unitId || null
        : user.unitId || null;

    const created = await prisma.kpiIndicator.create({
      data: {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description || null,
        periodId,
        perspectiveId,
        categoryId: categoryId || null,
        bidangId: resolvedBidangId,
        unitId: resolvedUnitId,
        picId: picId || null,
        measurementUnit: measurementUnit || "%",
        annualTarget: Number(annualTarget) || 0,
        q1Target: Number(q1Target ?? annualTarget) || 0,
        q2Target: Number(q2Target ?? annualTarget) || 0,
        q3Target: Number(q3Target ?? annualTarget) || 0,
        q4Target: Number(q4Target ?? annualTarget) || 0,
        weight: Number(weight) || 0,
        indicatorType: indicatorType || "HIGHER_IS_BETTER",
        direction: direction || (indicatorType === "LOWER_IS_BETTER" ? "NEGATIVE" : "POSITIVE"),
        calculationMethod: calculationMethod || null,
        dataSource: dataSource || null,
        strategicLevel: strategicLevel || "KPI",
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "CREATE_KPI",
        entityType: "KPI_INDICATOR",
        entityId: created.id,
        details: `Menambahkan indikator KPI ${created.code} - ${created.name}`,
      },
    });

    return NextResponse.json(
      { message: "Indikator KPI berhasil ditambahkan.", data: created },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menambahkan indikator KPI.", error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul KPI." },
      { status: 403 }
    );
  }
  if (!["SUPERADMIN", "KEPALA_BIDANG", "KEPALA_UNIT"].includes(user.role)) {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ message: "ID indikator wajib diisi." }, { status: 400 });
    }

    const existing = await prisma.kpiIndicator.findUnique({
      where: { id: body.id },
      select: { id: true, unitId: true, bidangId: true },
    });

    if (!existing) {
      return NextResponse.json({ message: "Indikator KPI tidak ditemukan." }, { status: 404 });
    }

    if (user.role === "KEPALA_UNIT" && existing.unitId !== user.unitId) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda hanya dapat mengubah indikator KPI unit Anda." },
        { status: 403 }
      );
    }

    if (
      user.role === "KEPALA_BIDANG" &&
      existing.bidangId !== user.unitId &&
      existing.unitId !== user.unitId
    ) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda hanya dapat mengubah indikator KPI bidang Anda." },
        { status: 403 }
      );
    }

    const updated = await prisma.kpiIndicator.update({
      where: { id: body.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.perspectiveId !== undefined ? { perspectiveId: body.perspectiveId } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId || null } : {}),
        ...(user.role === "SUPERADMIN" && body.bidangId !== undefined
          ? { bidangId: body.bidangId || null }
          : {}),
        ...(user.role === "SUPERADMIN" && body.unitId !== undefined
          ? { unitId: body.unitId || null }
          : {}),
        ...(body.picId !== undefined ? { picId: body.picId || null } : {}),
        ...(body.measurementUnit !== undefined ? { measurementUnit: body.measurementUnit } : {}),
        ...(body.annualTarget !== undefined ? { annualTarget: Number(body.annualTarget) } : {}),
        ...(body.q1Target !== undefined ? { q1Target: Number(body.q1Target) } : {}),
        ...(body.q2Target !== undefined ? { q2Target: Number(body.q2Target) } : {}),
        ...(body.q3Target !== undefined ? { q3Target: Number(body.q3Target) } : {}),
        ...(body.q4Target !== undefined ? { q4Target: Number(body.q4Target) } : {}),
        ...(body.weight !== undefined ? { weight: Number(body.weight) } : {}),
        ...(body.indicatorType !== undefined ? { indicatorType: body.indicatorType } : {}),
        ...(body.calculationMethod !== undefined ? { calculationMethod: body.calculationMethod } : {}),
        ...(body.dataSource !== undefined ? { dataSource: body.dataSource } : {}),
        ...(body.strategicLevel !== undefined ? { strategicLevel: body.strategicLevel } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      },
    });

    return NextResponse.json({ message: "Indikator KPI diperbarui.", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui indikator KPI.", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }
  const user = session.user as SessionUser;
  if (user.role === "STAFF_TU") {
    return NextResponse.json(
      { message: "Akses ditolak: Staff TU Unit tidak memiliki akses ke modul KPI." },
      { status: 403 }
    );
  }
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Hanya Superadmin yang dapat menghapus KPI." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID indikator wajib disertakan." }, { status: 400 });
    }

    await prisma.kpiIndicator.delete({ where: { id } });
    return NextResponse.json({ message: "Indikator KPI berhasil dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus indikator KPI.", error: error.message },
      { status: 500 }
    );
  }
}
