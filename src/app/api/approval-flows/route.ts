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
      orderBy: [{ documentCategory: "asc" }, { stepOrder: "asc" }, { createdAt: "asc" }],
    });

    const userIds = Array.from(
      new Set(flows.map((f) => f.approverUserId).filter((id): id is string => Boolean(id)))
    );
    const users =
      userIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true, email: true },
          })
        : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const enriched = flows.map((f) => ({
      ...f,
      approverUser: f.approverUserId ? userMap.get(f.approverUserId) || null : null,
    }));

    return NextResponse.json({ data: enriched });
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

    if (!documentCategory || !stepName || !approverRole) {
      return NextResponse.json(
        { message: "Kategori dokumen, nama persetujuan, dan peran penyetuju wajib diisi." },
        { status: 400 }
      );
    }

    const existingCount = await prisma.approvalFlow.count({
      where: { documentCategory },
    });

    const saved = await prisma.approvalFlow.create({
      data: {
        documentCategory,
        stepOrder: Number(stepOrder) || existingCount + 1,
        stepName: stepName.trim(),
        approverRole,
        approverSubRole: approverSubRole || null,
        approverUserId: approverUserId || null,
        isActive: true,
      },
    });

    return NextResponse.json({
      message: "Pihak penyetuju berhasil ditambahkan ke alur paralel.",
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
