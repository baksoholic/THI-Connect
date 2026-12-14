import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { testGoogleDriveConnection } from "@/lib/gdrive";
import { SessionUser } from "@/types";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat menguji koneksi Google Drive." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const {
      authMode,
      clientEmail,
      privateKey,
      oauthClientId,
      oauthClientSecret,
      oauthRefreshToken,
      folderId,
    } = body;

    // Filter placeholder masked agar memakai nilai tersimpan di database
    const clean = (val?: string) =>
      val && !val.includes("••••") ? val : undefined;

    const result = await testGoogleDriveConnection({
      authMode,
      clientEmail,
      privateKey: clean(privateKey),
      oauthClientId,
      oauthClientSecret: clean(oauthClientSecret),
      oauthRefreshToken: clean(oauthRefreshToken),
      folderId,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Uji koneksi gagal." },
      { status: 500 }
    );
  }
}
