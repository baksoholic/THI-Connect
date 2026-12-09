import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    const { name, email, password, roleName, unitCode } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Nama, email, dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // Periksa apakah email sudah terdaftar
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "Email ini sudah terdaftar. Silakan gunakan email lain atau login." },
        { status: 409 }
      );
    }

    // Role default: KEPALA_UNIT atau sesuai parameter yang valid
    const targetRoleName = roleName || "KEPALA_UNIT";
    const role = await prisma.role.findUnique({
      where: { name: targetRoleName },
    });

    if (!role) {
      return NextResponse.json(
        { message: "Role yang dipilih tidak ditemukan." },
        { status: 400 }
      );
    }

    // Unit jika ada
    let unitId: string | undefined = undefined;
    if (unitCode) {
      const unit = await prisma.unit.findUnique({
        where: { code: unitCode },
      });
      if (unit) unitId = unit.id;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email: cleanEmail,
        passwordHash,
        roleId: role.id,
        unitId,
        isEmailVerified: false,
      },
    });

    // Buat token verifikasi email (berlaku 24 jam)
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.emailVerification.create({
      data: {
        userId: user.id,
        token,
        expiresAt,
      },
    });

    // Kirim email aktivasi
    await sendVerificationEmail(cleanEmail, name, token);

    return NextResponse.json(
      {
        message:
          "Registrasi berhasil! Tautan verifikasi telah dikirim ke email Anda. Silakan cek inbox/spam.",
        userId: user.id,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error saat pendaftaran:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan pada server saat registrasi.", error: error.message },
      { status: 500 }
    );
  }
}
