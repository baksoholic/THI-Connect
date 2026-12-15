import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { sendTestSmtpEmail } from "@/lib/mailer";
import { SessionUser } from "@/types";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const targetEmail = (body.testEmail || user.email || "").trim();

    if (!targetEmail) {
      return NextResponse.json(
        { success: false, message: "Alamat email tujuan uji coba wajib diisi." },
        { status: 400 }
      );
    }

    await sendTestSmtpEmail(targetEmail);
    return NextResponse.json({
      success: true,
      message: `Email uji coba berhasil dikirim ke ${targetEmail}!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message: `Gagal mengirim email SMTP: ${error.message}`,
      },
      { status: 500 }
    );
  }
}
