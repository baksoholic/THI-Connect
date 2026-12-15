import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    const cleanEmail = typeof email === "string" ? email.toLowerCase().trim() : "";

    if (!cleanEmail) {
      return NextResponse.json(
        { message: "Alamat email wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (user && user.isActive) {
      const token = crypto.randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 jam

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetToken: token,
          resetTokenExpires: expires,
        },
      });

      const fwdHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
      const fwdProto =
        req.headers.get("x-forwarded-proto") ||
        (fwdHost.includes("localhost") ? "http" : "https");
      const baseUrl = fwdHost ? `${fwdProto}://${fwdHost}` : undefined;

      try {
        await sendPasswordResetEmail(user.email, user.name, token, baseUrl);
      } catch (mailErr) {
        console.error("Error sending reset password email:", mailErr);
        return NextResponse.json(
          {
            message:
              "Gagal mengirim email reset kata sandi. Pastikan pengaturan SMTP Gmail sudah benar.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      message:
        "Jika email terdaftar dan aktif, tautan reset kata sandi telah dikirim ke kotak masuk email Anda.",
    });
  } catch (error: any) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses permintaan." },
      { status: 500 }
    );
  }
}
