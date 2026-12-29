import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { SessionUser } from "@/types";

const DIREKTORAT_CODE_MAP: Record<string, string> = {
  "Bidang Pendidikan": "BID_PENDIDIKAN",
  "Bidang Keuangan": "BID_KEUANGAN",
  "Bidang SDM & Kerumahtanggaan": "BID_SDM_KERUMAHTANGGAAN",
  "Bidang Bisnis": "BID_BISNIS",
  "Bidang Sarana dan Prasarana Pendidikan": "BID_SARPRAS",
};

async function resolveCategoryAssignment(params: {
  userCategory?: string;
  subCategory?: string;
  unitId?: string | null;
  subRole?: string | null;
}) {
  const { userCategory, subCategory, unitId, subRole } = params;

  if (userCategory === "YAYASAN") {
    const yayasanUnit = await prisma.unit.findFirst({
      where: { OR: [{ category: "YAYASAN" }, { code: "YAYASAN" }] },
    });
    return {
      resolvedUnitId: yayasanUnit?.id || null,
      resolvedSubRole: subCategory || subRole || null,
    };
  }

  if (userCategory === "DIREKTORAT") {
    if (!subCategory) {
      return { resolvedUnitId: unitId || null, resolvedSubRole: null };
    }
    const mappedCode =
      DIREKTORAT_CODE_MAP[subCategory] ||
      `BID_${subCategory.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;

    let bidangUnit = await prisma.unit.findFirst({
      where: { OR: [{ code: mappedCode }, { name: subCategory }] },
    });

    if (!bidangUnit) {
      const yayasanUnit = await prisma.unit.findFirst({
        where: { OR: [{ category: "YAYASAN" }, { code: "YAYASAN" }] },
      });
      bidangUnit = await prisma.unit.create({
        data: {
          code: mappedCode,
          name: subCategory,
          category: "BIDANG",
          parentId: yayasanUnit?.id || null,
        },
      });
    }

    return {
      resolvedUnitId: bidangUnit.id,
      resolvedSubRole: null,
    };
  }

  if (userCategory === "UNIT") {
    return {
      resolvedUnitId: subCategory || unitId || null,
      resolvedSubRole: null,
    };
  }

  return {
    resolvedUnitId: unitId !== undefined ? unitId || null : undefined,
    resolvedSubRole: subRole !== undefined ? subRole || null : undefined,
  };
}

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
        failedLoginAttempts: true,
        lockedUntil: true,
        blockReason: true,
        blockedAt: true,
        source: true,
        syncedAt: true,
        createdAt: true,
        role: { select: { id: true, name: true, description: true } },
        unit: { select: { id: true, code: true, name: true, category: true } },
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
    const { name, email, password, roleId, unitId, subRole, userCategory, subCategory } = await req.json();

    if (!name || !email || !password || !roleId) {
      return NextResponse.json(
        { message: "Nama, email, password, dan role wajib diisi." },
        { status: 400 }
      );
    }

    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { message: "Kata sandi pengguna minimal 8 karakter." },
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

    const { resolvedUnitId, resolvedSubRole } = await resolveCategoryAssignment({
      userCategory,
      subCategory,
      unitId,
      subRole,
    });

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        name,
        email: cleanEmail,
        passwordHash,
        roleId,
        unitId: resolvedUnitId ?? null,
        subRole: resolvedSubRole ?? null,
        isEmailVerified: true, // Ditambahkan langsung oleh Superadmin = otomatis aktif
      },
      include: { role: true, unit: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "CREATE_USER",
        entityType: "USER",
        entityId: newUser.id,
        details: `Superadmin menambahkan pengguna ${newUser.email} (${newUser.role.name})`,
      },
    });

    return NextResponse.json(
      { message: "Pengguna baru berhasil ditambahkan.", user: newUser },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error POST /api/users:", error);
    return NextResponse.json(
      { message: "Gagal membuat pengguna." },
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

    const deleted = await prisma.user.delete({ where: { id: targetUserId } });

    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        action: "DELETE_USER",
        entityType: "USER",
        entityId: deleted.id,
        details: `Superadmin menghapus akun pengguna ${deleted.email}`,
      },
    });

    return NextResponse.json({ message: "Pengguna berhasil dihapus dari sistem." });
  } catch (error) {
    console.error("Error DELETE /api/users:", error);
    return NextResponse.json(
      { message: "Gagal menghapus pengguna." },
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
    const {
      id,
      name,
      email,
      roleId,
      unitId,
      subRole,
      userCategory,
      subCategory,
      isActive,
      isEmailVerified,
      password,
      blockReason,
      unlock,
    } = await req.json();
    if (!id) {
      return NextResponse.json({ message: "ID pengguna wajib diisi." }, { status: 400 });
    }

    if (id === currentUser.id && isActive === false) {
      return NextResponse.json(
        { message: "Tidak dapat memblokir akun Anda sendiri yang sedang aktif." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, isActive: true },
    });
    if (!existingUser) {
      return NextResponse.json({ message: "Pengguna tidak ditemukan." }, { status: 404 });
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
    const { resolvedUnitId, resolvedSubRole } = await resolveCategoryAssignment({
      userCategory,
      subCategory,
      unitId,
      subRole,
    });
    if (resolvedUnitId !== undefined) updateData.unitId = resolvedUnitId;
    if (resolvedSubRole !== undefined) updateData.subRole = resolvedSubRole;

    if (typeof isActive === "boolean") {
      updateData.isActive = isActive;
      if (isActive === false) {
        // Auto-cleanup keamanan saat akun diblokir: putuskan Google OAuth, hapus token reset, & paksa ganti sandi saat dibuka lagi
        updateData.googleId = null;
        updateData.resetToken = null;
        updateData.resetTokenExpires = null;
        updateData.mustChangePassword = true;
        updateData.blockedAt = new Date();
        updateData.blockReason =
          typeof blockReason === "string" && blockReason.trim()
            ? blockReason.trim().slice(0, 250)
            : "Diblokir oleh Superadmin";
      } else {
        updateData.blockedAt = null;
        updateData.blockReason = null;
        updateData.failedLoginAttempts = 0;
        updateData.lockedUntil = null;
      }
    }

    if (unlock === true) {
      updateData.failedLoginAttempts = 0;
      updateData.lockedUntil = null;
    }

    if (typeof isEmailVerified === "boolean") updateData.isEmailVerified = isEmailVerified;
    if (typeof password === "string" && password.trim().length > 0) {
      if (password.trim().length < 8) {
        return NextResponse.json(
          { message: "Kata sandi baru minimal 8 karakter." },
          { status: 400 }
        );
      }
      updateData.passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      include: { role: true, unit: true },
    });

    let auditAction = "UPDATE_USER_ROLE";
    let auditDetail = `Superadmin memperbarui data/role ${updated.email} menjadi ${updated.role.name}`;
    if (isActive === false && existingUser.isActive !== false) {
      auditAction = "BLOCK_USER";
      auditDetail = `Superadmin memblokir akun ${updated.email} (Google OAuth & token reset dicabut). Alasan: ${
        updateData.blockReason || "-"
      }`;
    } else if (isActive === true && existingUser.isActive === false) {
      auditAction = "UNBLOCK_USER";
      auditDetail = `Superadmin membuka kembali blokir akun ${updated.email}.`;
    } else if (unlock === true) {
      auditAction = "UNLOCK_USER";
      auditDetail = `Superadmin membuka kunci sementara akun ${updated.email}.`;
    }

    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        action: auditAction,
        entityType: "USER",
        entityId: updated.id,
        details: auditDetail,
      },
    });

    return NextResponse.json({
      message:
        auditAction === "BLOCK_USER"
          ? `Akun ${updated.name} berhasil diblokir dan seluruh sesi aktifnya dicabut.`
          : auditAction === "UNBLOCK_USER"
          ? `Akun ${updated.name} berhasil diaktifkan kembali.`
          : auditAction === "UNLOCK_USER"
          ? `Kunci sementara untuk akun ${updated.name} berhasil dibuka.`
          : "Data dan hak akses pengguna berhasil diperbarui.",
      user: updated,
    });
  } catch (error) {
    console.error("Error PATCH /api/users:", error);
    return NextResponse.json(
      { message: "Gagal memperbarui data pengguna." },
      { status: 500 }
    );
  }
}
