import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getOAuthConfig } from "@/lib/settings";
import { checkRateLimit, getClientIp } from "@/lib/security";
import { SessionUser } from "@/types";

const WEAK_NEXTAUTH_SECRETS = new Set([
  "",
  "thi-super-secret-key-change-in-production",
  "your-super-secret-key-at-least-32-chars",
]);

if (
  process.env.NODE_ENV === "production" &&
  WEAK_NEXTAUTH_SECRETS.has((process.env.NEXTAUTH_SECRET || "").trim())
) {
  console.error(
    "[SECURITY WARNING] NEXTAUTH_SECRET belum diset atau masih menggunakan nilai default yang lemah! Segera ganti di .env server."
  );
}

function buildAuthOptions(googleClientId: string, googleClientSecret: string): NextAuthOptions {
  return {
    session: {
      strategy: "jwt",
      maxAge: 7 * 24 * 60 * 60, // 7 hari
    },
    pages: {
      signIn: "/login",
      error: "/login",
    },
    providers: [
      // 1. Google OAuth 2.0 Provider (dinamis dari DB Settings / .env)
      GoogleProvider({
        clientId: googleClientId || "placeholder-google-client-id",
        clientSecret: googleClientSecret || "placeholder-google-client-secret",
      }),

    // 2. Credentials Provider (Email & Password)
    CredentialsProvider({
      name: "Akun Terdaftar",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email dan kata sandi wajib diisi.");
        }

        const cleanEmail = credentials.email.toLowerCase().trim();
        const clientIp = getClientIp(req?.headers as any);
        const ipLimit = checkRateLimit(`login:ip:${clientIp}`, 60, 15 * 60 * 1000);
        if (!ipLimit.allowed) {
          throw new Error(
            `Terlalu banyak percobaan login dari jaringan ini. Coba lagi dalam ${Math.ceil(
              ipLimit.retryAfterSeconds / 60
            )} menit.`
          );
        }

        const user = await prisma.user.findUnique({
          where: { email: cleanEmail },
          include: { role: true, unit: true },
        });

        if (!user || !user.passwordHash) {
          const unknownLimit = checkRateLimit(`login:unknown:${cleanEmail}`, 10, 15 * 60 * 1000);
          if (!unknownLimit.allowed) {
            throw new Error(
              `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(
                unknownLimit.retryAfterSeconds / 60
              )} menit.`
            );
          }
          throw new Error("Kredensial tidak valid atau akun belum terdaftar.");
        }

        // Validasi status aktif / blokir akun
        if (!user.isActive) {
          throw new Error("Akun Anda tidak punya akses ke aplikasi.");
        }

        // Validasi kunci sementara (auto-lockout)
        if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
          const remainMins = Math.max(
            1,
            Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000)
          );
          throw new Error(
            `Akun terkunci sementara karena percobaan login mencurigakan. Coba lagi dalam ${remainMins} menit atau hubungi Superadmin.`
          );
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!isPasswordValid) {
          const nextAttempts = (user.failedLoginAttempts || 0) + 1;
          const shouldLock = nextAttempts >= 5;
          const lockUntil = shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null;

          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: nextAttempts,
              ...(shouldLock ? { lockedUntil: lockUntil } : {}),
            },
          });

          await prisma.auditLog.create({
            data: {
              userId: user.id,
              action: shouldLock ? "ACCOUNT_TEMP_LOCKED" : "LOGIN_FAILED",
              entityType: "USER",
              entityId: user.id,
              ipAddress: clientIp,
              details: shouldLock
                ? `Akun ${user.email} dikunci sementara 15 menit setelah ${nextAttempts}x gagal login (IP: ${clientIp}).`
                : `Gagal login kata sandi salah ke-${nextAttempts} untuk ${user.email} (IP: ${clientIp}).`,
            },
          });

          if (shouldLock) {
            const superadmins = await prisma.user.findMany({
              where: { isActive: true, role: { name: "SUPERADMIN" } },
              select: { id: true },
            });
            if (superadmins.length > 0) {
              await prisma.notification.createMany({
                data: superadmins.map((sa) => ({
                  userId: sa.id,
                  title: "Peringatan Keamanan: Login Mencurigakan",
                  message: `Akun ${user.name} (${user.email}) mengalami ${nextAttempts}x gagal login beruntun dari IP ${clientIp} dan dikunci sementara selama 15 menit. Segera blokir akun jika dicurigai diretas.`,
                  type: "SECURITY_ALERT",
                  referenceId: user.id,
                })),
              });
            }
            throw new Error(
              "Terlalu banyak percobaan salah kata sandi (5x). Akun dikunci sementara 15 menit."
            );
          }

          throw new Error("Kata sandi yang Anda masukkan salah.");
        }

        // Validasi kepemilikan email
        if (!user.isEmailVerified) {
          throw new Error(
            "Akun belum diverifikasi. Silakan periksa inbox email Anda untuk mengaktifkan akun."
          );
        }

        // Reset counter gagal login jika berhasil masuk
        if (user.failedLoginAttempts > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: 0, lockedUntil: null },
          });
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.name as any,
          subRole: user.subRole,
          mustChangePassword: user.mustChangePassword,
          unitId: user.unitId,
          unitCode: user.unit?.code,
          unitName: user.unit?.name,
          avatarUrl: user.avatarUrl,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      // Jika login menggunakan Google OAuth
      if (account?.provider === "google") {
        if (!profile?.email) return false;

        const email = profile.email.toLowerCase();
        let dbUser = await prisma.user.findUnique({
          where: { email },
          include: { role: true, unit: true },
        });

        // Hanya akun yang sudah terdaftar dan aktif yang diizinkan masuk via Google OAuth
        if (!dbUser) {
          return `/login?error=${encodeURIComponent(
            "Akun Google Anda belum terdaftar di sistem. Silakan hubungi Superadmin."
          )}`;
        }

        if (!dbUser.isActive) {
          return `/login?error=${encodeURIComponent(
            "Akun Anda tidak punya akses ke aplikasi."
          )}`;
        }

        if (dbUser.lockedUntil && dbUser.lockedUntil.getTime() > Date.now()) {
          return `/login?error=${encodeURIComponent(
            "Akun sedang dikunci sementara karena percobaan login mencurigakan. Hubungi Superadmin."
          )}`;
        }

        // Update googleId & verified status jika akun terdaftar sudah ada
        if (!dbUser.googleId) {
          await prisma.user.update({
            where: { id: dbUser.id },
            data: {
              googleId: account.providerAccountId,
              isEmailVerified: true,
              avatarUrl: (profile as any).picture || dbUser.avatarUrl,
            },
          });
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.subRole = (user as any).subRole;
        token.mustChangePassword = (user as any).mustChangePassword;
        token.unitId = (user as any).unitId;
        token.unitCode = (user as any).unitCode;
        token.unitName = (user as any).unitName;
        token.avatarUrl = (user as any).avatarUrl;
        token.revoked = false;
      } else if (token.email) {
        // Refresh detail user dari database pada refresh sesi & cabut jika dinonaktifkan/dihapus
        const dbUser = await prisma.user.findUnique({
          where: { email: String(token.email).toLowerCase() },
          include: { role: true, unit: true },
        });
        if (!dbUser || !dbUser.isActive || (dbUser.lockedUntil && dbUser.lockedUntil.getTime() > Date.now())) {
          token.revoked = true;
          token.id = undefined;
          token.role = undefined;
          token.unitId = undefined;
          return token;
        }
        token.revoked = false;
        token.id = dbUser.id;
        token.role = dbUser.role.name;
        token.subRole = dbUser.subRole;
        token.mustChangePassword = dbUser.mustChangePassword;
        token.unitId = dbUser.unitId;
        token.unitCode = dbUser.unit?.code;
        token.unitName = dbUser.unit?.name;
        token.avatarUrl = dbUser.avatarUrl;
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.revoked || !token?.id) {
        return { expires: session.expires } as any;
      }
      if (token && session.user) {
        const customUser = session.user as SessionUser;
        customUser.id = token.id as string;
        customUser.role = token.role as any;
        customUser.subRole = token.subRole as string | null | undefined;
        customUser.mustChangePassword = Boolean(token.mustChangePassword);
        customUser.unitId = token.unitId as string | undefined;
        customUser.unitCode = token.unitCode as string | undefined;
        customUser.unitName = token.unitName as string | undefined;
        customUser.avatarUrl = token.avatarUrl as string | undefined;
      }
      return session;
    },
  },
  };
}

export const authOptions: NextAuthOptions = buildAuthOptions(
  process.env.GOOGLE_CLIENT_ID || "",
  process.env.GOOGLE_CLIENT_SECRET || ""
);

export async function getAuthOptions(): Promise<NextAuthOptions> {
  const oauth = await getOAuthConfig();
  return buildAuthOptions(oauth.clientId, oauth.clientSecret);
}
