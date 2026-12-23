import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat melakukan restore database." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    if (!body || body.metadata?.app !== "THI-Connect" || !body.data) {
      return NextResponse.json(
        { message: "Format berkas backup tidak valid. Pastikan menggunakan file JSON hasil backup THI-Connect." },
        { status: 400 }
      );
    }

    const d = body.data;
    if (!Array.isArray(d.roles) || !Array.isArray(d.users) || !Array.isArray(d.units)) {
      return NextResponse.json(
        { message: "Data backup tidak lengkap (roles, units, atau users tidak ditemukan)." },
        { status: 400 }
      );
    }

    if (d.users.length === 0 || d.roles.length === 0) {
      return NextResponse.json(
        { message: "Data backup tidak boleh kosong pada tabel roles atau users." },
        { status: 400 }
      );
    }

    const arr = (key: string): any[] => (Array.isArray(d[key]) ? d[key] : []);

    await prisma.$transaction(
      async (tx) => {
        // 1. Hapus seluruh data dalam urutan terbalik dependensi FK
        await tx.workProgramKpi.deleteMany();
        await tx.workProgram.deleteMany();
        await tx.landAsset.deleteMany();
        await tx.kpiEvaluation.deleteMany();
        await tx.kpiRealizationHistory.deleteMany();
        await tx.kpiRealization.deleteMany();
        await tx.kpiIndicator.deleteMany();
        await tx.kpiCategory.deleteMany();
        await tx.strategicPerspective.deleteMany();
        await tx.academicEvent.deleteMany();
        await tx.academicPeriod.deleteMany();
        await tx.documentApprovalStep.deleteMany();
        await tx.documentDeleteRequest.deleteMany();
        await tx.documentAccess.deleteMany();
        await tx.document.deleteMany();
        await tx.approvalFlow.deleteMany();
        await tx.documentType.deleteMany();
        await tx.notification.deleteMany();
        await tx.emailVerification.deleteMany();
        await tx.employeeMood.deleteMany();
        await tx.auditLog.deleteMany();
        await tx.hrmsSyncLog.deleteMany();
        await tx.systemSetting.deleteMany();
        await tx.user.deleteMany();
        await tx.unit.updateMany({ data: { parentId: null } });
        await tx.unit.deleteMany();
        await tx.role.deleteMany();

        // 2. Masukkan kembali data sesuai urutan dependensi FK
        if (arr("roles").length) {
          await tx.role.createMany({ data: arr("roles") });
        }

        const units = arr("units");
        if (units.length) {
          await tx.unit.createMany({
            data: units.map((u) => ({ ...u, parentId: null })),
          });
          for (const u of units) {
            if (u.parentId) {
              await tx.unit.update({
                where: { id: u.id },
                data: { parentId: u.parentId },
              });
            }
          }
        }

        if (arr("users").length) {
          await tx.user.createMany({ data: arr("users") });
        }
        if (arr("emailVerifications").length) {
          await tx.emailVerification.createMany({ data: arr("emailVerifications") });
        }
        if (arr("documentTypes").length) {
          await tx.documentType.createMany({ data: arr("documentTypes") });
        }
        if (arr("approvalFlows").length) {
          await tx.approvalFlow.createMany({ data: arr("approvalFlows") });
        }
        if (arr("documents").length) {
          await tx.document.createMany({ data: arr("documents") });
        }
        if (arr("documentAccesses").length) {
          await tx.documentAccess.createMany({ data: arr("documentAccesses") });
        }
        if (arr("documentApprovalSteps").length) {
          await tx.documentApprovalStep.createMany({ data: arr("documentApprovalSteps") });
        }
        if (arr("documentDeleteRequests").length) {
          await tx.documentDeleteRequest.createMany({ data: arr("documentDeleteRequests") });
        }
        if (arr("notifications").length) {
          await tx.notification.createMany({ data: arr("notifications") });
        }
        if (arr("auditLogs").length) {
          await tx.auditLog.createMany({ data: arr("auditLogs") });
        }
        if (arr("systemSettings").length) {
          await tx.systemSetting.createMany({ data: arr("systemSettings") });
        }
        if (arr("hrmsSyncLogs").length) {
          await tx.hrmsSyncLog.createMany({ data: arr("hrmsSyncLogs") });
        }
        if (arr("academicPeriods").length) {
          await tx.academicPeriod.createMany({ data: arr("academicPeriods") });
        }
        if (arr("academicEvents").length) {
          await tx.academicEvent.createMany({ data: arr("academicEvents") });
        }
        if (arr("strategicPerspectives").length) {
          await tx.strategicPerspective.createMany({ data: arr("strategicPerspectives") });
        }
        if (arr("kpiCategories").length) {
          await tx.kpiCategory.createMany({ data: arr("kpiCategories") });
        }
        if (arr("kpiIndicators").length) {
          await tx.kpiIndicator.createMany({ data: arr("kpiIndicators") });
        }
        if (arr("kpiRealizations").length) {
          await tx.kpiRealization.createMany({ data: arr("kpiRealizations") });
        }
        if (arr("kpiRealizationHistories").length) {
          await tx.kpiRealizationHistory.createMany({ data: arr("kpiRealizationHistories") });
        }
        if (arr("kpiEvaluations").length) {
          await tx.kpiEvaluation.createMany({ data: arr("kpiEvaluations") });
        }
        if (arr("workPrograms").length) {
          await tx.workProgram.createMany({ data: arr("workPrograms") });
        }
        if (arr("workProgramKpis").length) {
          await tx.workProgramKpi.createMany({ data: arr("workProgramKpis") });
        }
        if (arr("employeeMoods").length) {
          await tx.employeeMood.createMany({ data: arr("employeeMoods") });
        }
        if (arr("landAssets").length) {
          await tx.landAsset.createMany({ data: arr("landAssets") });
        }

        const restoredAdmin = await tx.user.findUnique({ where: { id: user.id } });
        await tx.auditLog.create({
          data: {
            userId: restoredAdmin ? user.id : null,
            action: "RESTORE_DATABASE",
            entityType: "SYSTEM",
            details: `Superadmin (${user.email}) melakukan restore database dari backup tanggal ${body.metadata?.exportedAt || "-"}.`,
          },
        });
      },
      { timeout: 60000 }
    );

    return NextResponse.json({
      message: "Database berhasil di-restore secara menyeluruh.",
      restoredCounts: {
        users: arr("users").length,
        units: arr("units").length,
        documents: arr("documents").length,
        kpiIndicators: arr("kpiIndicators").length,
      },
    });
  } catch (error: any) {
    console.error("Error restore database:", error);
    return NextResponse.json(
      { message: "Gagal melakukan restore database.", error: error.message },
      { status: 500 }
    );
  }
}
