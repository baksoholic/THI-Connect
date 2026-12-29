import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadDocumentToStorage } from "@/lib/gdrive";
import { ALL_INITIAL_HOUSEHOLD_TRANSACTIONS } from "@/lib/householdFinanceSeed";
import { sanitizeExternalUrl } from "@/lib/security";
import {
  HOUSEHOLD_EXPENSE_CATEGORIES,
  canAccessHouseholdFinance,
  classifyIncomeCategory,
  normalizeHouseholdCategory,
} from "@/lib/householdFinanceCatalog";
import { SessionUser } from "@/types";

export const dynamic = "force-dynamic";

async function ensureInitialHouseholdSeed() {
  const count = await prisma.householdTransaction.count();
  if (count > 0) return;

  await prisma.householdTransaction.createMany({
    data: ALL_INITIAL_HOUSEHOLD_TRANSACTIONS.map((item) => ({
      rowNumber: item.rowNumber,
      type: item.type,
      transactionDate: new Date(`${item.transactionDate}T08:00:00.000Z`),
      category: item.category,
      description: item.description,
      amount: item.amount,
      notes: item.notes || null,
      receiptName: item.receiptName || null,
      receiptUrl: item.receiptUrl || null,
      source: item.source,
    })),
  });
}

function buildReceiptFilename(type: string, txDate: Date, originalName: string): string {
  const y = txDate.getFullYear();
  const m = String(txDate.getMonth() + 1).padStart(2, "0");
  const d = String(txDate.getDate()).padStart(2, "0");
  const lastDot = originalName.lastIndexOf(".");
  const ext = lastDot !== -1 ? originalName.slice(lastDot).toLowerCase() : ".jpg";
  const prefix = type === "INCOME" ? "MASUK" : "KELUAR";
  return `KAS-RT-${prefix}-${y}${m}${d}-${Date.now()}${ext}`;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (!canAccessHouseholdFinance(user)) {
    return NextResponse.json(
      {
        message:
          "Akses ditolak: Modul Keuangan Kerumahtanggaan hanya untuk Level Yayasan dan Kepala Bidang Keuangan.",
      },
      { status: 403 }
    );
  }

  try {
    await ensureInitialHouseholdSeed();

    const { searchParams } = new URL(req.url);
    const typeFilter = (searchParams.get("type") || "").trim().toUpperCase();
    const categoryFilter = (searchParams.get("category") || "").trim();
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const receiptFilter = (searchParams.get("receipt") || "").trim(); // "with" | "without"
    const dateFromParam = (searchParams.get("dateFrom") || "").trim();
    const dateToParam = (searchParams.get("dateTo") || "").trim();
    const sortDir = searchParams.get("sort") === "asc" ? "asc" : "desc";

    const allRows = await prisma.householdTransaction.findMany({
      orderBy: [{ transactionDate: "asc" }, { rowNumber: "asc" }, { createdAt: "asc" }],
    });

    const fromTs = dateFromParam
      ? new Date(`${dateFromParam}T00:00:00.000Z`).getTime()
      : null;
    const toTs = dateToParam
      ? new Date(`${dateToParam}T23:59:59.999Z`).getTime()
      : null;

    // 1. Hitung Ringkasan Rekap (Mengikuti Logika Rekap Kas Rumah Tangga & Sheet Bulanan)
    let allTimeIncome = 0;
    let allTimeExpense = 0;
    let carryOverIncome = 0;
    let carryOverExpense = 0;
    let periodIncome = 0;
    let periodExpense = 0;
    let periodExpenseWithReceipt = 0;
    let periodExpenseCount = 0;
    let periodIncomeCount = 0;

    const categoryTotals = new Map<string, { category: string; total: number; count: number }>();
    for (const cat of HOUSEHOLD_EXPENSE_CATEGORIES) {
      categoryTotals.set(cat, { category: cat, total: 0, count: 0 });
    }

    const monthlyMap = new Map<
      string,
      { monthKey: string; label: string; income: number; expense: number; runningBalance: number }
    >();

    for (const row of allRows) {
      const ts = row.transactionDate.getTime();
      const amt = row.amount || 0;

      if (row.type === "INCOME") allTimeIncome += amt;
      else allTimeExpense += amt;

      // Tren bulanan (seluruh data historis kronologis)
      const d = row.transactionDate;
      const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const monthLabel = d.toLocaleDateString("id-ID", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
      const mEntry = monthlyMap.get(monthKey) || {
        monthKey,
        label: monthLabel,
        income: 0,
        expense: 0,
        runningBalance: 0,
      };
      if (row.type === "INCOME") mEntry.income += amt;
      else mEntry.expense += amt;
      monthlyMap.set(monthKey, mEntry);

      // Saldo Bawaan (sebelum dateFrom)
      if (fromTs !== null && ts < fromTs) {
        if (row.type === "INCOME") carryOverIncome += amt;
        else carryOverExpense += amt;
      }

      // Masuk dalam periode filter?
      const inRange =
        (fromTs === null || ts >= fromTs) && (toTs === null || ts <= toTs);

      if (inRange) {
        if (row.type === "INCOME") {
          periodIncome += amt;
          periodIncomeCount += 1;
        } else {
          periodExpense += amt;
          periodExpenseCount += 1;
          if (row.receiptUrl) periodExpenseWithReceipt += 1;

          const normCat = normalizeHouseholdCategory(row.category, "EXPENSE");
          const catEntry = categoryTotals.get(normCat) || {
            category: normCat,
            total: 0,
            count: 0,
          };
          catEntry.total += amt;
          catEntry.count += 1;
          categoryTotals.set(normCat, catEntry);
        }
      }
    }

    let running = 0;
    const monthlyTrend = Array.from(monthlyMap.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => {
        running += m.income - m.expense;
        return { ...m, runningBalance: running };
      });

    const carryOverBalance = carryOverIncome - carryOverExpense;
    const closingBalance = carryOverBalance + periodIncome - periodExpense;

    // 2. Filter daftar transaksi sesuai query tabel
    const filtered = allRows.filter((row) => {
      const ts = row.transactionDate.getTime();
      if (fromTs !== null && ts < fromTs) return false;
      if (toTs !== null && ts > toTs) return false;
      if (typeFilter === "INCOME" || typeFilter === "EXPENSE") {
        if (row.type !== typeFilter) return false;
      }
      if (categoryFilter) {
        const norm = normalizeHouseholdCategory(row.category, row.type as "INCOME" | "EXPENSE");
        if (norm !== categoryFilter && row.category !== categoryFilter) return false;
      }
      if (receiptFilter === "with" && !row.receiptUrl) return false;
      if (receiptFilter === "without" && Boolean(row.receiptUrl)) return false;
      if (search) {
        const hay = [
          row.description,
          row.category,
          row.notes || "",
          row.receiptName || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sortDir === "desc") {
      filtered.reverse();
    }

    return NextResponse.json({
      data: filtered,
      summary: {
        allTimeIncome,
        allTimeExpense,
        allTimeBalance: allTimeIncome - allTimeExpense,
        carryOverBalance,
        periodIncome,
        periodExpense,
        closingBalance,
        periodIncomeCount,
        periodExpenseCount,
        periodExpenseWithReceipt,
        byCategory: Array.from(categoryTotals.values()).map((c) => ({
          ...c,
          percentage: periodExpense > 0 ? Math.round((c.total / periodExpense) * 1000) / 10 : 0,
        })),
        monthlyTrend,
      },
    });
  } catch (error: any) {
    console.error("Error GET /api/household-finance:", error);
    return NextResponse.json(
      { message: "Gagal memuat data keuangan kerumahtanggaan.", error: error.message },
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
  if (!canAccessHouseholdFinance(user)) {
    return NextResponse.json(
      { message: "Akses ditolak: Modul ini hanya untuk Level Yayasan dan Kepala Bidang Keuangan." },
      { status: 403 }
    );
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let type: "INCOME" | "EXPENSE" = "EXPENSE";
    let transactionDateStr = "";
    let category = "";
    let description = "";
    let amountNum = 0;
    let notes = "";
    let receiptName = "";
    let receiptUrl = "";
    let receiptFileId = "";
    let source = "MANUAL";
    let isCloudStorage: boolean | undefined = undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      type = (formData.get("type") as string)?.toUpperCase() === "INCOME" ? "INCOME" : "EXPENSE";
      transactionDateStr = ((formData.get("transactionDate") as string) || "").trim();
      category = ((formData.get("category") as string) || "").trim();
      description = ((formData.get("description") as string) || "").trim();
      amountNum = Number(formData.get("amount") || 0);
      notes = ((formData.get("notes") as string) || "").trim();
      receiptUrl = sanitizeExternalUrl((formData.get("receiptUrl") as string) || "") || "";
      receiptName = ((formData.get("receiptName") as string) || "").trim();
      const captureSource = ((formData.get("captureSource") as string) || "").trim();
      if (captureSource === "MOBILE_CAMERA") source = "MOBILE_CAMERA";

      const file = formData.get("file") as File | null;
      if (file && file.size > 0) {
        const parsedDate = transactionDateStr ? new Date(`${transactionDateStr}T08:00:00.000Z`) : new Date();
        const storedFilename = buildReceiptFilename(
          type,
          Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
          file.name || "bukti-transaksi.jpg"
        );
        const buffer = Buffer.from(await file.arrayBuffer());
        const uploaded = await uploadDocumentToStorage(
          buffer,
          file.type || "image/jpeg",
          storedFilename
        );
        receiptUrl = uploaded.webViewLink;
        receiptFileId = uploaded.fileId;
        receiptName = receiptName || file.name || storedFilename;
        isCloudStorage = uploaded.isCloudStorage;
      }
    } else {
      const body = await req.json();
      type = String(body.type || "").toUpperCase() === "INCOME" ? "INCOME" : "EXPENSE";
      transactionDateStr = String(body.transactionDate || "").trim();
      category = String(body.category || "").trim();
      description = String(body.description || "").trim();
      amountNum = Number(body.amount || 0);
      notes = String(body.notes || "").trim();
      receiptName = String(body.receiptName || "").trim();
      receiptUrl = sanitizeExternalUrl(String(body.receiptUrl || "")) || "";
    }

    if (!transactionDateStr || !description || !Number.isFinite(amountNum) || amountNum <= 0) {
      return NextResponse.json(
        { message: "Tanggal, uraian transaksi, dan nominal (> 0) wajib diisi." },
        { status: 400 }
      );
    }

    const txDate = new Date(`${transactionDateStr}T08:00:00.000Z`);
    if (Number.isNaN(txDate.getTime())) {
      return NextResponse.json({ message: "Format tanggal tidak valid." }, { status: 400 });
    }

    const finalCategory =
      type === "INCOME"
        ? category || classifyIncomeCategory(description)
        : normalizeHouseholdCategory(category, "EXPENSE");

    const created = await prisma.householdTransaction.create({
      data: {
        type,
        transactionDate: txDate,
        category: finalCategory,
        description,
        amount: amountNum,
        notes: notes || null,
        receiptName: receiptName || (receiptUrl ? "Bukti Transaksi" : null),
        receiptUrl: receiptUrl || null,
        receiptFileId: receiptFileId || null,
        source,
        createdById: user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: type === "INCOME" ? "CREATE_HOUSEHOLD_INCOME" : "CREATE_HOUSEHOLD_EXPENSE",
        entityType: "HOUSEHOLD_TRANSACTION",
        entityId: created.id,
        details: `${user.name} mencatat ${type === "INCOME" ? "Penerimaan" : "Pengeluaran"} RT [${finalCategory}] "${description}" sebesar Rp ${amountNum.toLocaleString("id-ID")}`,
      },
    });

    return NextResponse.json(
      {
        message:
          isCloudStorage === true
            ? "Transaksi & foto bukti berhasil disimpan ke Google Drive Yayasan."
            : "Transaksi kas kerumahtanggaan berhasil disimpan.",
        data: created,
        isCloudStorage,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error POST /api/household-finance:", error);
    return NextResponse.json(
      { message: "Gagal menyimpan transaksi keuangan.", error: error.message },
      { status: 500 }
    );
  }
}
