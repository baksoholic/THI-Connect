import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/types";

const ALLOWED_MOODS = ["VERY_HAPPY", "HAPPY", "NEUTRAL", "TIRED", "STRESSED"] as const;

function getJakartaDateString(): string {
  // Format YYYY-MM-DD in Asia/Jakarta (UTC+7)
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

async function buildDailyMoodPayload(userId: string, todayDate: string) {
  const [myMood, allTodayMoods] = await Promise.all([
    prisma.employeeMood.findUnique({
      where: {
        userId_moodDate: {
          userId,
          moodDate: todayDate,
        },
      },
    }),
    prisma.employeeMood.findMany({
      where: { moodDate: todayDate },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            unit: { select: { code: true, name: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const counts: Record<string, number> = {
    VERY_HAPPY: 0,
    HAPPY: 0,
    NEUTRAL: 0,
    TIRED: 0,
    STRESSED: 0,
  };

  for (const item of allTodayMoods) {
    if (counts[item.mood] !== undefined) {
      counts[item.mood]++;
    }
  }

  return {
    todayDate,
    myMood,
    totalCount: allTodayMoods.length,
    counts,
    recentMoods: allTodayMoods.slice(0, 10).map((m) => ({
      id: m.id,
      mood: m.mood,
      note: m.note,
      userName: m.user.name,
      unitCode: m.user.unit?.code || null,
      updatedAt: m.updatedAt,
    })),
  };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const todayDate = getJakartaDateString();

  try {
    const payload = await buildDailyMoodPayload(user.id, todayDate);
    return NextResponse.json(payload);
  } catch (error: any) {
    console.error("Error GET /api/moods:", error);
    return NextResponse.json(
      { message: "Gagal memuat data mood pegawai.", error: error.message },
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
  const todayDate = getJakartaDateString();

  try {
    const body = await req.json();
    const mood = typeof body.mood === "string" ? body.mood.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) : null;

    if (!ALLOWED_MOODS.includes(mood as any)) {
      return NextResponse.json(
        { message: "Pilihan mood tidak valid." },
        { status: 400 }
      );
    }

    await prisma.employeeMood.upsert({
      where: {
        userId_moodDate: {
          userId: user.id,
          moodDate: todayDate,
        },
      },
      update: {
        mood,
        note: note || null,
      },
      create: {
        userId: user.id,
        mood,
        note: note || null,
        moodDate: todayDate,
      },
    });

    const payload = await buildDailyMoodPayload(user.id, todayDate);
    return NextResponse.json({
      message: "Mood hari ini berhasil dicatat!",
      ...payload,
    });
  } catch (error: any) {
    console.error("Error POST /api/moods:", error);
    return NextResponse.json(
      { message: "Gagal menyimpan mood pegawai.", error: error.message },
      { status: 500 }
    );
  }
}
