import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import fs from "fs";
import path from "path";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessHouseholdFinance } from "@/lib/householdFinanceCatalog";
import { isYayasanAdminRole } from "@/lib/documentCatalog";
import { SessionUser } from "@/types";

const INLINE_SAFE_MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const ATTACHMENT_MIME_MAP: Record<string, string> = {
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain",
};

async function canReadUploadedFile(user: SessionUser, safeName: string): Promise<boolean> {
  if (isYayasanAdminRole(user.role)) {
    return true;
  }

  // 1. Bukti transaksi Kas Kerumahtanggaan (KAS-RT-...)
  const encodedName = encodeURIComponent(safeName);
  const householdTx = await prisma.householdTransaction.findFirst({
    where: {
      OR: [
        { receiptUrl: `/api/uploads/${safeName}` },
        { receiptUrl: `/api/uploads/${encodedName}` },
        { receiptUrl: `/uploads/${safeName}` },
      ],
    },
    select: { id: true },
  });
  if (householdTx || safeName.startsWith("KAS-RT-")) {
    return canAccessHouseholdFinance(user);
  }

  // 2. Bukti realisasi KPI
  const kpiEvidence = await prisma.kpiRealization.findFirst({
    where: {
      OR: [
        { evidenceFilename: safeName },
        { evidenceUrl: `/api/uploads/${safeName}` },
        { evidenceUrl: `/api/uploads/${encodedName}` },
      ],
    },
    include: {
      indicator: {
        select: { unitId: true, bidangId: true, picId: true },
      },
    },
  });
  if (kpiEvidence) {
    if (user.role === "STAFF_TU") return false;
    if (user.role === "REVIEWER") return true;
    if (user.role === "PIC_KPI") return kpiEvidence.indicator.picId === user.id;
    if (user.role === "KEPALA_BIDANG") {
      return (
        kpiEvidence.indicator.bidangId === user.unitId ||
        kpiEvidence.indicator.unitId === user.unitId
      );
    }
    if (user.role === "KEPALA_UNIT") {
      return kpiEvidence.indicator.unitId === user.unitId;
    }
    return false;
  }

  // 3. Arsip Dokumen / Persuratan / Laporan
  const doc = await prisma.document.findFirst({
    where: { storedFilename: safeName },
    select: {
      isPublic: true,
      unitId: true,
      uploaderId: true,
      unit: {
        select: { parentId: true },
      },
      accesses: {
        where: { userId: user.id },
        select: { id: true },
      },
      approvalSteps: {
        where: {
          OR: [
            { approverUserId: user.id },
            { approverRole: user.role },
          ],
        },
        select: { id: true },
      },
    },
  });

  if (!doc) {
    return false;
  }

  return (
    doc.isPublic ||
    doc.uploaderId === user.id ||
    (Boolean(user.unitId) && doc.unitId === user.unitId) ||
    (user.role === "KEPALA_BIDANG" &&
      Boolean(user.unitId) &&
      doc.unit?.parentId === user.unitId) ||
    doc.accesses.length > 0 ||
    doc.approvalSteps.length > 0
  );
}

export async function GET(
  _req: Request,
  { params }: { params: { filename: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;

  try {
    const rawName = decodeURIComponent(params.filename || "");
    const safeName = path.basename(rawName);
    if (!safeName || safeName === "." || safeName === ".." || safeName !== rawName) {
      return NextResponse.json({ message: "Nama berkas tidak valid." }, { status: 400 });
    }

    const allowed = await canReadUploadedFile(user, safeName);
    if (!allowed) {
      return NextResponse.json(
        { message: "Akses ditolak: Anda tidak memiliki izin membuka berkas ini." },
        { status: 403 }
      );
    }

    const uploadRoot = path.resolve(process.cwd(), "public", "uploads");
    const filePath = path.resolve(uploadRoot, safeName);
    if (!filePath.startsWith(uploadRoot + path.sep) || !fs.existsSync(filePath)) {
      return NextResponse.json({ message: "Berkas tidak ditemukan." }, { status: 404 });
    }

    const fileBuffer = await fs.promises.readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();
    const isInlineSafe = Boolean(INLINE_SAFE_MIME_MAP[ext]);
    const contentType =
      INLINE_SAFE_MIME_MAP[ext] ||
      ATTACHMENT_MIME_MAP[ext] ||
      "application/octet-stream";

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${isInlineSafe ? "inline" : "attachment"}; filename="${encodeURIComponent(
          safeName
        )}"`,
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Error reading uploaded file:", error);
    return NextResponse.json(
      { message: "Gagal membaca berkas." },
      { status: 500 }
    );
  }
}
