import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { SessionUser } from "@/types";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  // User management hanya dapat diakses oleh SUPERADMIN
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang berhak mengelola data pengguna." },
      { status: 403 }
    );
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        externalId: true,
        nip: true,
        position: true,
        name: true,
        email: true,
        roleId: true,
        unitId: true,
        subRole: true,
        isEmailVerified: true,
        isActive: true,
        source: true,
        syncedAt: true,
        createdAt: true,
        role: { select: { id: true, name: true, description: true } },
        unit: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const roles = await prisma.role.findMany();
    const units = await prisma.unit.findMany({ orderBy: { name: "asc" } });

    return NextResponse.json({ users, roles, units });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat pengguna.", error: error.message },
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
      { message: "Akses ditolak: Hanya Superadmin yang berhak menambah pengguna." },
      { status: 403 }
    );
  }

  try {
    const { name, email, password, roleId, unitId } = await req.json();

    if (!name || !email || !password || !roleId) {
      return NextResponse.json(
        { message: "Nama, email, password, dan role wajib diisi." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return NextResponse.json(
        { message: "Email pengguna sudah terdaftar di sistem." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        name,
        email: cleanEmail,
        passwordHash,
        roleId,
        unitId: unitId || null,
        isEmailVerified: true, // Ditambahkan langsung oleh Superadmin = otomatis aktif
      },
      include: { role: true, unit: true },
    });

    return NextResponse.json(
      { message: "Pengguna baru berhasil ditambahkan.", user: newUser },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal membuat pengguna.", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const currentUser = session.user as SessionUser;
  if (currentUser.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang berhak menghapus pengguna." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const targetUserId = searchParams.get("id");

    if (!targetUserId) {
      return NextResponse.json({ message: "ID Pengguna wajib disertakan." }, { status: 400 });
    }

    if (targetUserId === currentUser.id) {
      return NextResponse.json(
        { message: "Tidak dapat menghapus akun Anda sendiri yang sedang aktif." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: targetUserId } });

    return NextResponse.json({ message: "Pengguna berhasil dihapus dari sistem." });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal menghapus pengguna.", error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const currentUser = session.user as SessionUser;
  if (currentUser.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang berhak mengubah peran/data pengguna." },
      { status: 403 }
    );
  }

  try {
    const { id, name, email, roleId, unitId, subRole, isActive, isEmailVerified, password } = await req.json();
    if (!id) {
      return NextResponse.json({ message: "ID pengguna wajib diisi." }, { status: 400 });
    }

    const updateData: any = {};
    if (typeof name === "string" && name.trim()) updateData.name = name.trim();
    if (typeof email === "string" && email.trim()) {
      const cleanEmail = email.toLowerCase().trim();
      const duplicate = await prisma.user.findFirst({
        where: { email: cleanEmail, id: { not: id } },
      });
      if (duplicate) {
        return NextResponse.json(
          { message: "Alamat email sudah digunakan oleh pengguna lain." },
          { status: 409 }
        );
      }
      updateData.email = cleanEmail;
    }
    if (typeof roleId === "string" && roleId) {
      updateData.roleId = roleId;
      updateData.roleLocked = true; // Kunci role agar sinkronisasi HRMS berikutnya tidak menimpa
    }
    if (unitId !== undefined) updateData.unitId = unitId || null;
    if (subRole !== undefined) updateData.subRole = subRole || null;
    if (typeof isActive === "boolean") updateData.isActive = isActive;
    if (typeof isEmailVerified === "boolean") updateData.isEmailVerified = isEmailVerified;
    if (typeof password === "string" && password.trim().length >= 6) {
      updateData.passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      include: { role: true, unit: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        action: "UPDATE_USER_ROLE",
        entityType: "USER",
        entityId: updated.id,
        details: `Superadmin memperbarui data/role ${updated.email} menjadi ${updated.role.name}`,
      },
    });

    return NextResponse.json({
      message: "Data dan hak akses pengguna berhasil diperbarui.",
      user: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui data pengguna.", error: error.message },
      { status: 500 }
    );
  }
}
