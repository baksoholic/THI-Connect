import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat melakukan backup database." },
      { status: 403 }
    );
  }

  try {
    const [
      roles,
      units,
      users,
      emailVerifications,
      documentTypes,
      approvalFlows,
      documents,
      documentAccesses,
      documentApprovalSteps,
      notifications,
      auditLogs,
      systemSettings,
      hrmsSyncLogs,
      academicPeriods,
      academicEvents,
      strategicPerspectives,
      kpiCategories,
      kpiIndicators,
      kpiRealizations,
      kpiRealizationHistories,
      kpiEvaluations,
      workPrograms,
      workProgramKpis,
      employeeMoods,
      landAssets,
      documentDeleteRequests,
      householdTransactions,
    ] = await Promise.all([
      prisma.role.findMany(),
      prisma.unit.findMany(),
      prisma.user.findMany(),
      prisma.emailVerification.findMany(),
      prisma.documentType.findMany(),
      prisma.approvalFlow.findMany(),
      prisma.document.findMany(),
      prisma.documentAccess.findMany(),
      prisma.documentApprovalStep.findMany(),
      prisma.notification.findMany(),
      prisma.auditLog.findMany(),
      prisma.systemSetting.findMany(),
      prisma.hrmsSyncLog.findMany(),
      prisma.academicPeriod.findMany(),
      prisma.academicEvent.findMany(),
      prisma.strategicPerspective.findMany(),
      prisma.kpiCategory.findMany(),
      prisma.kpiIndicator.findMany(),
      prisma.kpiRealization.findMany(),
      prisma.kpiRealizationHistory.findMany(),
      prisma.kpiEvaluation.findMany(),
      prisma.workProgram.findMany(),
      prisma.workProgramKpi.findMany(),
      prisma.employeeMood.findMany(),
      prisma.landAsset.findMany(),
      prisma.documentDeleteRequest.findMany(),
      prisma.householdTransaction.findMany(),
    ]);

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const filename = `thi-connect-backup-${stamp}.json`;

    const backupPayload = {
      metadata: {
        app: "THI-Connect",
        version: "1.0",
        exportedAt: now.toISOString(),
        exportedBy: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        counts: {
          roles: roles.length,
          units: units.length,
          users: users.length,
          documents: documents.length,
          documentTypes: documentTypes.length,
          approvalFlows: approvalFlows.length,
          academicPeriods: academicPeriods.length,
          academicEvents: academicEvents.length,
          kpiIndicators: kpiIndicators.length,
          kpiRealizations: kpiRealizations.length,
          workPrograms: workPrograms.length,
          systemSettings: systemSettings.length,
          auditLogs: auditLogs.length,
          landAssets: landAssets.length,
          householdTransactions: householdTransactions.length,
        },
      },
      data: {
        roles,
        units,
        users: users.map((u) => ({
          ...u,
          resetToken: null,
          resetTokenExpires: null,
        })),
        emailVerifications: [],
        documentTypes,
        approvalFlows,
        documents,
        documentAccesses,
        documentApprovalSteps,
        notifications,
        auditLogs,
        systemSettings,
        hrmsSyncLogs,
        academicPeriods,
        academicEvents,
        strategicPerspectives,
        kpiCategories,
        kpiIndicators,
        kpiRealizations,
        kpiRealizationHistories,
        kpiEvaluations,
        workPrograms,
        workProgramKpis,
        employeeMoods,
        landAssets,
        documentDeleteRequests,
        householdTransactions,
      },
    };

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "BACKUP_DATABASE",
        entityType: "SYSTEM",
        details: `Superadmin mengunduh backup database (${filename}) - ${users.length} users, ${documents.length} dokumen, ${kpiIndicators.length} KPI.`,
      },
    });

    return new NextResponse(JSON.stringify(backupPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    console.error("Error backup database:", error);
    return NextResponse.json(
      { message: "Gagal membuat backup database.", error: error.message },
      { status: 500 }
    );
  }
}
