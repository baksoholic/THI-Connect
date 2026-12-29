import { NextResponse } from "next/server";

/**
 * Registrasi publik dinonaktifkan demi keamanan aplikasi internal YPI THI.
 * Akun pengguna hanya dapat dibuat oleh Superadmin atau disinkronkan dari HRMS.
 */
export async function POST() {
  return NextResponse.json(
    {
      message:
        "Pendaftaran mandiri dinonaktifkan. Aplikasi ini hanya untuk internal YPI THI — silakan hubungi Superadmin untuk pembuatan akun.",
    },
    { status: 403 }
  );
}
