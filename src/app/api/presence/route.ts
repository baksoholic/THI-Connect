import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

export const dynamic = "force-dynamic";

const ONLINE_WINDOW_MS = 90 * 1000; // 90 detik terakhir dianggap online

async function fetchOnlineUsers() {
  const cutoff = new Date(Date.now() - ONLINE_WINDOW_MS);
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      lastActiveAt: { gte: cutoff },
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      subRole: true,
      lastActiveAt: true,
      lastActivePath: true,
      role: { select: { name: true } },
      unit: { select: { code: true, name: true } },
    },
    orderBy: { lastActiveAt: "desc" },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    avatarUrl: u.avatarUrl,
    role: u.role.name,
    subRole: u.subRole,
    unitCode: u.unit?.code || null,
    unitName: u.unit?.name || null,
    lastActiveAt: u.lastActiveAt?.toISOString() || null,
    lastActivePath: u.lastActivePath || "/dashboard",
  }));
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  try {
    const onlineUsers = await fetchOnlineUsers();
    return NextResponse.json({ users: onlineUsers });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memuat daftar pengguna online.", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;

  try {
    let activePath = "/dashboard";
    try {
      const body = await req.json();
      if (typeof body?.path === "string" && body.path.startsWith("/")) {
        activePath = body.path.slice(0, 120);
      }
    } catch {
      // Abaikan jika body kosong
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastActiveAt: new Date(),
        lastActivePath: activePath,
      },
    });

    const onlineUsers = await fetchOnlineUsers();
    return NextResponse.json({ users: onlineUsers });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memperbarui status online.", error: error.message },
      { status: 500 }
    );
  }
}
