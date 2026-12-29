import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSetting, saveSettings } from "@/lib/settings";
import { validateSafeExternalHttpsUrl } from "@/lib/security";
import { SessionUser } from "@/types";

const GOOGLE_CALENDAR_ICS_URL_KEY = "GOOGLE_CALENDAR_ICS_URL";
const GOOGLE_HOLIDAY_ENABLED_KEY = "GOOGLE_HOLIDAY_ENABLED";
const INDONESIAN_HOLIDAY_ICS =
  "https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics";

function normalizeIcsUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  // Treat as Google Calendar ID (e.g., email or xxx@group.calendar.google.com)
  return `https://calendar.google.com/calendar/ical/${encodeURIComponent(trimmed)}/public/basic.ics`;
}

function parseIcsDate(raw: string): Date | null {
  const clean = raw.trim();
  // Format: YYYYMMDD or YYYYMMDDTHHMMSSZ
  const dateOnly = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return new Date(
      Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 0, 0, 0)
    );
  }
  const dateTime = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (dateTime) {
    return new Date(
      Date.UTC(
        Number(dateTime[1]),
        Number(dateTime[2]) - 1,
        Number(dateTime[3]),
        Number(dateTime[4]),
        Number(dateTime[5]),
        Number(dateTime[6])
      )
    );
  }
  return null;
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function parseIcsEvents(icsContent: string) {
  // Unfold wrapped lines (RFC 5545)
  const unfolded = icsContent.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  let calendarName = "";
  const events: Array<{
    uid: string;
    summary: string;
    description: string;
    startDate: Date;
    endDate: Date;
    isAllDay: boolean;
  }> = [];

  let inEvent = false;
  let uid = "";
  let summary = "";
  let description = "";
  let dtStartRaw = "";
  let dtEndRaw = "";
  let status = "";

  for (const line of lines) {
    if (!inEvent && line.startsWith("X-WR-CALNAME:")) {
      calendarName = unescapeIcsText(line.slice("X-WR-CALNAME:".length).trim());
      continue;
    }
    if (line === "BEGIN:VEVENT") {
      inEvent = true;
      uid = "";
      summary = "";
      description = "";
      dtStartRaw = "";
      dtEndRaw = "";
      status = "";
      continue;
    }
    if (line === "END:VEVENT") {
      if (inEvent && uid && summary && dtStartRaw && status.toUpperCase() !== "CANCELLED") {
        const startDate = parseIcsDate(dtStartRaw);
        let endDate = dtEndRaw ? parseIcsDate(dtEndRaw) : null;
        const isAllDay = /^\d{8}$/.test(dtStartRaw.trim());

        if (startDate) {
          if (!endDate) {
            endDate = new Date(startDate);
          } else if (isAllDay && endDate.getTime() > startDate.getTime()) {
            // ICS DTEND for all-day events is exclusive; subtract 1 second
            endDate = new Date(endDate.getTime() - 1000);
          }
          events.push({
            uid,
            summary: unescapeIcsText(summary),
            description: unescapeIcsText(description),
            startDate,
            endDate,
            isAllDay,
          });
        }
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).split(";")[0].toUpperCase();
    const valPart = line.slice(colonIdx + 1);

    if (keyPart === "UID") uid = valPart.trim();
    else if (keyPart === "SUMMARY") summary = valPart.trim();
    else if (keyPart === "DESCRIPTION") description = valPart.trim();
    else if (keyPart === "DTSTART") dtStartRaw = valPart.trim();
    else if (keyPart === "DTEND") dtEndRaw = valPart.trim();
    else if (keyPart === "STATUS") status = valPart.trim();
  }

  return { calendarName, events };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const [googleCalendarUrl, googleHolidayEnabled] = await Promise.all([
    getSetting(GOOGLE_CALENDAR_ICS_URL_KEY, ""),
    getSetting(GOOGLE_HOLIDAY_ENABLED_KEY, "true"),
  ]);

  return NextResponse.json({
    googleCalendarUrl,
    googleHolidayEnabled: googleHolidayEnabled !== "false",
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Hanya Superadmin yang dapat mengatur sinkronisasi Google Calendar." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const rawUrl = typeof body.googleCalendarUrl === "string" ? body.googleCalendarUrl.trim() : "";
    const holidayEnabled = body.googleHolidayEnabled !== false;

    await saveSettings([
      { key: GOOGLE_CALENDAR_ICS_URL_KEY, value: rawUrl, group: "CALENDAR" },
      {
        key: GOOGLE_HOLIDAY_ENABLED_KEY,
        value: holidayEnabled ? "true" : "false",
        group: "CALENDAR",
      },
    ]);

    let syncedHolidays = 0;
    let syncedGoogleCalendar = 0;
    const errors: string[] = [];
    const minDate = new Date("2025-01-01T00:00:00Z");

    // 1. Sync Indonesian National Holidays from Google
    if (holidayEnabled) {
      try {
        const res = await fetch(INDONESIAN_HOLIDAY_ICS, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const icsText = await res.text();
        const { events: parsedRaw } = parseIcsEvents(icsText);
        const parsed = parsedRaw.filter((e) => e.endDate >= minDate);

        for (const ev of parsed) {
          const extId = `HOLIDAY_${ev.uid}`;
          await prisma.academicEvent.upsert({
            where: { externalId: extId },
            update: {
              title: ev.summary,
              description: ev.description || "Hari Libur Nasional Indonesia (Google Calendar)",
              category: "LIBUR_NASIONAL",
              startDate: ev.startDate,
              endDate: ev.endDate,
              isAllDay: ev.isAllDay,
              source: "GOOGLE_HOLIDAY",
            },
            create: {
              externalId: extId,
              source: "GOOGLE_HOLIDAY",
              title: ev.summary,
              description: ev.description || "Hari Libur Nasional Indonesia (Google Calendar)",
              category: "LIBUR_NASIONAL",
              startDate: ev.startDate,
              endDate: ev.endDate,
              isAllDay: ev.isAllDay,
            },
          });
          syncedHolidays++;
        }
      } catch (err: any) {
        errors.push(`Gagal menarik Libur Nasional Google: ${err.message}`);
      }
    }

    // 2. Sync Custom Google Calendar (ICS / Public ID)
    if (rawUrl) {
      try {
        const icsUrl = validateSafeExternalHttpsUrl(normalizeIcsUrl(rawUrl));
        const res = await fetch(icsUrl, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const icsText = await res.text();
        if (!icsText.includes("BEGIN:VCALENDAR")) {
          throw new Error("URL tidak mengembalikan format iCal (.ics) yang valid.");
        }
        const { calendarName, events: parsedRaw } = parseIcsEvents(icsText);
        const parsed = parsedRaw.filter((e) => e.endDate >= minDate);

        if (parsedRaw.length === 0) {
          errors.push(
            `Kalender "${calendarName || "Google Calendar"}" berhasil diakses, tetapi berisi 0 acara (VEVENT). Pastikan kalender sudah memiliki acara dan izin publiknya disetel ke "Lihat semua detail acara" (bukan hanya lihat waktu kosong/sibuk), atau gunakan "Alamat rahasia dalam format iCal" (private-.../basic.ics).`
          );
        }

        for (const ev of parsed) {
          const extId = `GCAL_${ev.uid}`;
          await prisma.academicEvent.upsert({
            where: { externalId: extId },
            update: {
              title: ev.summary,
              description: ev.description || "Agenda dari Google Calendar",
              category: "KEGIATAN_AKADEMIK",
              startDate: ev.startDate,
              endDate: ev.endDate,
              isAllDay: ev.isAllDay,
              source: "GOOGLE_CALENDAR",
            },
            create: {
              externalId: extId,
              source: "GOOGLE_CALENDAR",
              title: ev.summary,
              description: ev.description || "Agenda dari Google Calendar",
              category: "KEGIATAN_AKADEMIK",
              startDate: ev.startDate,
              endDate: ev.endDate,
              isAllDay: ev.isAllDay,
            },
          });
          syncedGoogleCalendar++;
        }
      } catch (err: any) {
        errors.push(`Gagal menarik Google Calendar Yayasan: ${err.message}`);
      }
    }

    return NextResponse.json({
      message:
        errors.length > 0
          ? `Sinkronisasi selesai dengan peringatan: ${errors.join(" | ")}`
          : `Sinkronisasi berhasil! ${syncedHolidays} libur nasional & ${syncedGoogleCalendar} agenda Google Calendar diperbarui.`,
      syncedHolidays,
      syncedGoogleCalendar,
      errors,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Gagal memproses sinkronisasi Google Calendar.", error: error.message },
      { status: 500 }
    );
  }
}
