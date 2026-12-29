import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteDocumentFromStorage, uploadDocumentToStorage } from "@/lib/gdrive";
import { canAccessHouseholdFinance, normalizeHouseholdCategory } from "@/lib/householdFinanceCatalog";
import { sanitizeExternalUrl } from "@/lib/security";
import { SessionUser } from "@/types";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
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
    const existing = await prisma.householdTransaction.findUnique({
      where: { id: params.id },
    });
    if (!existing) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    const updateData: any = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const dateStr = ((formData.get("transactionDate") as string) || "").trim();
      const category = ((formData.get("category") as string) || "").trim();
      const description = ((formData.get("description") as string) || "").trim();
      const amountRaw = formData.get("amount");
      const notes = formData.get("notes");
      const receiptUrlInput = formData.get("receiptUrl");
      const receiptNameInput = formData.get("receiptName");

      if (dateStr) {
        const parsed = new Date(`${dateStr}T08:00:00.000Z`);
        if (!Number.isNaN(parsed.getTime())) updateData.transactionDate = parsed;
      }
      if (category) {
        updateData.category = normalizeHouseholdCategory(
          category,
          existing.type as "INCOME" | "EXPENSE"
        );
      }
      if (description) updateData.description = description;
      if (amountRaw !== null && Number(amountRaw) > 0) {
        updateData.amount = Number(amountRaw);
      }
      if (typeof notes === "string") updateData.notes = notes.trim() || null;
      if (typeof receiptUrlInput === "string") {
        updateData.receiptUrl = sanitizeExternalUrl(receiptUrlInput);
      }
      if (typeof receiptNameInput === "string") {
        updateData.receiptName = receiptNameInput.trim() || null;
      }

      const file = formData.get("file") as File | null;
      if (file && file.size > 0) {
        const txDate = updateData.transactionDate || existing.transactionDate;
        const y = txDate.getFullYear();
        const m = String(txDate.getMonth() + 1).padStart(2, "0");
        const d = String(txDate.getDate()).padStart(2, "0");
        const lastDot = (file.name || "").lastIndexOf(".");
        const ext = lastDot !== -1 ? file.name.slice(lastDot).toLowerCase() : ".jpg";
        const storedFilename = `KAS-RT-${existing.type === "INCOME" ? "MASUK" : "KELUAR"}-${y}${m}${d}-${Date.now()}${ext}`;

        const buffer = Buffer.from(await file.arrayBuffer());
        const uploaded = await uploadDocumentToStorage(
          buffer,
          file.type || "image/jpeg",
          storedFilename
        );
        updateData.receiptUrl = uploaded.webViewLink;
        updateData.receiptFileId = uploaded.fileId;
        updateData.receiptName = file.name || storedFilename;
      }
    } else {
      const body = await req.json();
      if (body.transactionDate) {
        const parsed = new Date(`${String(body.transactionDate)}T08:00:00.000Z`);
        if (!Number.isNaN(parsed.getTime())) updateData.transactionDate = parsed;
      }
      if (typeof body.category === "string" && body.category.trim()) {
        updateData.category = normalizeHouseholdCategory(
          body.category,
          existing.type as "INCOME" | "EXPENSE"
        );
      }
      if (typeof body.description === "string" && body.description.trim()) {
        updateData.description = body.description.trim();
      }
      if (typeof body.amount === "number" && body.amount > 0) {
        updateData.amount = body.amount;
      }
      if (body.notes !== undefined) {
        updateData.notes = typeof body.notes === "string" ? body.notes.trim() || null : null;
      }
      if (body.receiptName !== undefined) {
        updateData.receiptName =
          typeof body.receiptName === "string" ? body.receiptName.trim() || null : null;
      }
      if (body.receiptUrl !== undefined) {
        updateData.receiptUrl =
          typeof body.receiptUrl === "string" ? sanitizeExternalUrl(body.receiptUrl) : null;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ message: "Tidak ada perubahan data." }, { status: 400 });
    }

    const updated = await prisma.householdTransaction.update({
      where: { id: params.id },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_HOUSEHOLD_TRANSACTION",
        entityType: "HOUSEHOLD_TRANSACTION",
        entityId: updated.id,
        details: `${user.name} memperbarui transaksi kas RT "${updated.description}" (Rp ${updated.amount.toLocaleString("id-ID")})`,
      },
    });

    return NextResponse.json({ message: "Transaksi berhasil diperbarui.", data: updated });
  } catch (error: any) {
    console.error("Error PATCH /api/household-finance/[id]:", error);
    return NextResponse.json(
      { message: "Gagal memperbarui transaksi.", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  const canDelete =
    canAccessHouseholdFinance(user) &&
    (user.role === "SUPERADMIN" || user.role === "KEPALA_BIDANG");
  if (!canDelete) {
    return NextResponse.json(
      { message: "Hanya Superadmin atau Kepala Bidang Keuangan yang dapat menghapus transaksi." },
      { status: 403 }
    );
  }

  try {
    const existing = await prisma.householdTransaction.findUnique({
      where: { id: params.id },
    });
    if (!existing) {
      return NextResponse.json({ message: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    // Jika file diunggah lokal/Drive langsung oleh modul ini, bersihkan berkasnya
    if (existing.receiptFileId && existing.receiptName) {
      await deleteDocumentFromStorage(existing.receiptFileId, existing.receiptName).catch(
        () => {}
      );
    }

    await prisma.householdTransaction.delete({ where: { id: params.id } });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "DELETE_HOUSEHOLD_TRANSACTION",
        entityType: "HOUSEHOLD_TRANSACTION",
        entityId: existing.id,
        details: `${user.name} menghapus transaksi kas RT "${existing.description}" (Rp ${existing.amount.toLocaleString("id-ID")})`,
      },
    });

    return NextResponse.json({ message: "Transaksi berhasil dihapus." });
  } catch (error: any) {
    console.error("Error DELETE /api/household-finance/[id]:", error);
    return NextResponse.json(
      { message: "Gagal menghapus transaksi.", error: error.message },
      { status: 500 }
    );
  }
}
