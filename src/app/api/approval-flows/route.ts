import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  try {
    const flows = await prisma.approvalFlow.findMany({
      orderBy: [{ documentCategory: "asc" }, { stepOrder: "asc" }],
    });
    return NextResponse.json({ data: flows });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat alur persetujuan.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Hanya Superadmin yang dapat mengatur alur persetujuan." },
      { status: 403 }
    );
  }

  try {
    const { documentCategory, stepOrder, stepName, approverRole, approverSubRole, approverUserId } =
      await req.json();

    if (!documentCategory || !stepOrder || !stepName || !approverRole) {
      return NextResponse.json(
        { message: "Kategori dokumen, urutan tahap, nama tahap, dan peran penyetuju wajib diisi." },
        { status: 400 }
      );
    }

    const saved = await prisma.approvalFlow.upsert({
      where: {
        documentCategory_stepOrder: {
          documentCategory,
          stepOrder: Number(stepOrder),
        },
      },
      update: {
        stepName: stepName.trim(),
        approverRole,
        approverSubRole: approverSubRole || null,
        approverUserId: approverUserId || null,
        isActive: true,
      },
      create: {
        documentCategory,
        stepOrder: Number(stepOrder),
        stepName: stepName.trim(),
        approverRole,
        approverSubRole: approverSubRole || null,
        approverUserId: approverUserId || null,
        isActive: true,
      },
    });

    return NextResponse.json({
      message: "Tahap alur persetujuan berhasil disimpan.",
      data: saved,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menyimpan alur persetujuan.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID tahap wajib disertakan." }, { status: 400 });
    }
    await prisma.approvalFlow.delete({ where: { id } });
    return NextResponse.json({ message: "Tahap alur persetujuan dihapus." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus tahap alur persetujuan.", error: error.message },
      { status: 500 }
    );
  }
}
