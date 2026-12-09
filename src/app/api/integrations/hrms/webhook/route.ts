import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  verifyHrmsRequest,
  syncUnitsFromHrms,
  syncUsersFromHrms,
  deactivateUsersFromHrms,
  HrmsUnitPayload,
  HrmsUserPayload,
} from "@/lib/hrmsSync";

/**
 * Inbound Webhook Endpoint untuk menerima update real-time Data Pengguna & Data Unit Kerja
 * dari aplikasi HRMS (MongoDB).
 *
 * Header Autentikasi:
 * - x-api-key: <HRMS_WEBHOOK_SECRET / HRMS_API_KEY>
 * - atau Authorization: Bearer <HRMS_WEBHOOK_SECRET>
 * - atau x-hrms-signature: sha256=<HMAC_HEX>
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const authCheck = await verifyHrmsRequest(req.headers, rawBody);

    if (!authCheck.valid) {
      return NextResponse.json(
        { success: false, message: authCheck.reason || "Unauthorized" },
        { status: 401 }
      );
    }

    const body = JSON.parse(rawBody || "{}");
    const eventType: string = body.event || body.eventType || "batch.sync";

    const unitsToSync: HrmsUnitPayload[] = [];
    const usersToSync: HrmsUserPayload[] = [];

    // 1. Format batch: { units: [...], users: [...] }
    if (Array.isArray(body.units)) unitsToSync.push(...body.units);
    if (Array.isArray(body.users)) usersToSync.push(...body.users);
    if (Array.isArray(body.employees)) usersToSync.push(...body.employees);

    // 2. Format single event: { event: "unit.updated", data: {...} } atau { unit: {...} }
    if (body.unit) unitsToSync.push(body.unit);
    if (body.user) usersToSync.push(body.user);
    if (body.employee) usersToSync.push(body.employee);

    if (body.data) {
      if (eventType.startsWith("unit")) {
        if (Array.isArray(body.data)) unitsToSync.push(...body.data);
        else unitsToSync.push(body.data);
      } else if (eventType.startsWith("user") || eventType.startsWith("employee")) {
        const list = Array.isArray(body.data) ? body.data : [body.data];
        if (
          eventType === "user.deleted" ||
          eventType === "employee.deleted" ||
          eventType === "employee.resign"
        ) {
          const deactResult = await deactivateUsersFromHrms(list);
          await prisma.hrmsSyncLog.create({
            data: {
              direction: "WEBHOOK_INBOUND",
              eventType,
              status: "SUCCESS",
              recordsTotal: deactResult.total,
              recordsSaved: deactResult.saved,
              message: `Menonaktifkan ${deactResult.saved} pengguna (${eventType})`,
            },
          });
          return NextResponse.json({
            success: true,
            status: "SUCCESS",
            eventType,
            userResult: deactResult,
          });
        }
        for (const u of list) {
          if (eventType === "user.deactivated" || eventType === "employee.deactivated") {
            u.isActive = false;
          }
          usersToSync.push(u);
        }
      }
    }

    const unitResult =
      unitsToSync.length > 0
        ? await syncUnitsFromHrms(unitsToSync)
        : { total: 0, saved: 0, errors: [] as string[] };

    const userResult =
      usersToSync.length > 0
        ? await syncUsersFromHrms(usersToSync)
        : { total: 0, saved: 0, errors: [] as string[] };

    const totalRecords = unitResult.total + userResult.total;
    const savedRecords = unitResult.saved + userResult.saved;
    const allErrors = [...unitResult.errors, ...userResult.errors];

    const status =
      totalRecords === 0
        ? "FAILED"
        : allErrors.length === 0
        ? "SUCCESS"
        : savedRecords > 0
        ? "PARTIAL"
        : "FAILED";

    await prisma.hrmsSyncLog.create({
      data: {
        direction: "WEBHOOK_INBOUND",
        eventType,
        status,
        recordsTotal: totalRecords,
        recordsSaved: savedRecords,
        message:
          totalRecords === 0
            ? "Payload tidak mengandung data unit atau pengguna."
            : allErrors.length > 0
            ? allErrors.slice(0, 3).join(" | ")
            : `Webhook berhasil menyinkronkan ${unitResult.saved} unit dan ${userResult.saved} pengguna.`,
        payload: JSON.stringify({ unitResult, userResult }),
      },
    });

    return NextResponse.json(
      {
        success: status !== "FAILED",
        status,
        eventType,
        units: unitResult,
        users: userResult,
      },
      { status: status === "FAILED" && totalRecords === 0 ? 400 : 200 }
    );
  } catch (error: any) {
    console.error("HRMS Webhook Error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memproses webhook HRMS.", error: error.message },
      { status: 500 }
    );
  }
}
