import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/security";

export async function POST(req: Request) {
  try {
    const clientIp = getClientIp(req.headers);
    const ipLimit = checkRateLimit(`reset-pwd:ip:${clientIp}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          message: `Terlalu banyak percobaan reset kata sandi. Coba lagi dalam ${Math.ceil(
            ipLimit.retryAfterSeconds / 60
          )} menit.`,
        },
        { status: 429 }
      );
    }

    const { token, newPassword } = await req.json();

    if (!token || typeof token !== "string" || token.length < 32) {
      return NextResponse.json(
        { message: "Token reset kata sandi tidak valid." },
        { status: 400 }
      );
    }

    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
      return NextResponse.json(
        { message: "Kata sandi baru minimal 8 karakter." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { resetToken: token },
    });

    if (
      !user ||
      !user.isActive ||
      !user.resetTokenExpires ||
      user.resetTokenExpires.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { message: "Tautan reset kata sandi tidak valid atau sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        resetToken: null,
        resetTokenExpires: null,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "RESET_PASSWORD",
        entityType: "USER",
        entityId: user.id,
        details: `${user.email} mengatur ulang kata sandi via tautan email.`,
      },
    });

    return NextResponse.json({
      message: "Kata sandi berhasil diperbarui! Silakan login dengan kata sandi baru Anda.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { message: "Gagal mengatur ulang kata sandi." },
      { status: 500 }
    );
  }
}
