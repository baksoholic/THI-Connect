import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ message: "Token verifikasi tidak valid." }, { status: 400 });
  }

  try {
    const record = await prisma.emailVerification.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!record) {
      return NextResponse.json(
        { message: "Tautan verifikasi tidak ditemukan atau sudah kadaluarsa." },
        { status: 404 }
      );
    }

    if (new Date() > record.expiresAt) {
      // Hapus token yang expired
      await prisma.emailVerification.delete({ where: { id: record.id } });
      return NextResponse.json(
        { message: "Tautan verifikasi telah kadaluarsa. Silakan ajukan registrasi ulang." },
        { status: 410 }
      );
    }

    // Aktifkan akun pengguna
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { isEmailVerified: true },
      }),
      prisma.emailVerification.delete({
        where: { id: record.id },
      }),
    ]);

    return NextResponse.json({
      message: "Email berhasil diverifikasi! Akun Anda kini telah aktif. Silakan masuk.",
      success: true,
    });
  } catch (error: any) {
    console.error("Error verifikasi email:", error);
    return NextResponse.json(
      { message: "Gagal memproses verifikasi email.", error: error.message },
      { status: 500 }
    );
  }
}
