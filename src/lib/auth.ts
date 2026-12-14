import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getOAuthConfig } from "@/lib/settings";
import { SessionUser } from "@/types";

function buildAuthOptions(googleClientId: string, googleClientSecret: string): NextAuthOptions {
  return {
    session: {
      strategy: "jwt",
      maxAge: 30 * 24 * 60 * 60, // 30 hari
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
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email dan kata sandi wajib diisi.");
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email.toLowerCase() },
          include: { role: true, unit: true },
        });

        if (!user || !user.passwordHash) {
          throw new Error("Kredensial tidak valid atau akun belum terdaftar.");
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!isPasswordValid) {
          throw new Error("Kata sandi yang Anda masukkan salah.");
        }

        // Validasi status aktif / kunci akses akun
        if (!user.isActive) {
          throw new Error("Akun Anda tidak punya akses ke aplikasi.");
        }

        // Validasi kepemilikan email
        if (!user.isEmailVerified) {
          throw new Error(
            "Akun belum diverifikasi. Silakan periksa inbox email Anda untuk mengaktifkan akun."
          );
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

        // Jika user belum ada, tolak atau buat akun default menunggu aktivasi role oleh superadmin
        if (!dbUser) {
          // Cari role default KEPALA_UNIT atau YAYASAN
          const defaultRole = await prisma.role.findFirst({
            where: { name: "KEPALA_UNIT" },
          });

          if (!defaultRole) return false;

          dbUser = await prisma.user.create({
            data: {
              email,
              name: profile.name || "Pengguna Google",
              googleId: account.providerAccountId,
              isEmailVerified: true, // Google email otomatis verified
              avatarUrl: (profile as any).picture || null,
              roleId: defaultRole.id,
            },
            include: { role: true, unit: true },
          });
        } else {
          if (!dbUser.isActive) {
            return `/login?error=${encodeURIComponent("Akun Anda tidak punya akses ke aplikasi.")}`;
          }
          // Update googleId & verified status jika sudah ada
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
      } else if (token.email) {
        // Refresh detail user dari database pada refresh sesi
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          include: { role: true, unit: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role.name;
          token.subRole = dbUser.subRole;
          token.mustChangePassword = dbUser.mustChangePassword;
          token.unitId = dbUser.unitId;
          token.unitCode = dbUser.unit?.code;
          token.unitName = dbUser.unit?.name;
          token.avatarUrl = dbUser.avatarUrl;
        }
      }
      return token;
    },
    async session({ session, token }) {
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
