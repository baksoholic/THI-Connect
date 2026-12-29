import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { checkRateLimit, getClientIp } from "@/lib/security";

function resolveTrustedResetBaseUrl(req: Request): string | undefined {
  const envUrl = (process.env.NEXTAUTH_URL || "").trim().replace(/\/+$/, "");
  if (envUrl && /^https?:\/\/[^/]+$/i.test(envUrl)) {
    return envUrl;
  }
  const host = (req.headers.get("host") || "").trim();
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    return `http://${host}`;
  }
  return undefined;
}

export async function POST(req: Request) {
  try {
    const clientIp = getClientIp(req.headers);
    const ipLimit = checkRateLimit(`forgot-pwd:ip:${clientIp}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          message: `Terlalu banyak permintaan reset kata sandi. Silakan coba lagi dalam ${Math.ceil(
            ipLimit.retryAfterSeconds / 60
          )} menit.`,
        },
        { status: 429 }
      );
    }

    const { email } = await req.json();
    const cleanEmail = typeof email === "string" ? email.toLowerCase().trim() : "";

    if (!cleanEmail) {
      return NextResponse.json(
        { message: "Alamat email wajib diisi." },
        { status: 400 }
      );
    }

    const emailLimit = checkRateLimit(`forgot-pwd:email:${cleanEmail}`, 3, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          message:
            "Permintaan untuk email ini melebihi batas sementara. Silakan tunggu beberapa menit.",
        },
        { status: 429 }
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

      const baseUrl = resolveTrustedResetBaseUrl(req);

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
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses permintaan." },
      { status: 500 }
    );
  }
}
