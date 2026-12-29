import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeBhumiUrl } from "@/lib/landAssetMap";
import { sanitizeExternalUrl } from "@/lib/security";
import { SessionUser } from "@/types";

const ALLOWED_LAND_ASSET_ROLES = ["SUPERADMIN", "YAYASAN"];

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (!ALLOWED_LAND_ASSET_ROLES.includes(user.role)) {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya pengguna Yayasan atau Superadmin yang dapat mengubah data asset tanah." },
      { status: 403 }
    );
  }

  try {
    const existing = await prisma.landAsset.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: "Asset tanah tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const {
      assetNumber,
      name,
      assetType,
      location,
      areaSqm,
      valuation,
      ownershipStatus,
      ownershipNumber,
      scanDocumentName,
      scanDocumentUrl,
      action,
      priority,
      progressStatus,
      targetCompletion,
      gmapsInput,
      bhumiUrl,
      notes,
    } = body;

    const updated = await prisma.landAsset.update({
      where: { id: params.id },
      data: {
        ...(assetNumber !== undefined
          ? {
              assetNumber:
                assetNumber !== null && assetNumber !== "" ? Number(assetNumber) : null,
            }
          : {}),
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {}),
        ...(assetType !== undefined ? { assetType: String(assetType || "Tanah").trim() } : {}),
        ...(location !== undefined ? { location: location ? String(location).trim() : null } : {}),
        ...(areaSqm !== undefined
          ? { areaSqm: areaSqm !== null && areaSqm !== "" ? Number(areaSqm) : null }
          : {}),
        ...(valuation !== undefined
          ? { valuation: valuation !== null && valuation !== "" ? Number(valuation) : null }
          : {}),
        ...(ownershipStatus !== undefined
          ? { ownershipStatus: ownershipStatus ? String(ownershipStatus).trim() : null }
          : {}),
        ...(ownershipNumber !== undefined
          ? { ownershipNumber: ownershipNumber ? String(ownershipNumber).trim() : null }
          : {}),
        ...(scanDocumentName !== undefined
          ? { scanDocumentName: scanDocumentName ? String(scanDocumentName).trim() : null }
          : {}),
        ...(scanDocumentUrl !== undefined
          ? { scanDocumentUrl: scanDocumentUrl ? sanitizeExternalUrl(String(scanDocumentUrl)) : null }
          : {}),
        ...(action !== undefined ? { action: action ? String(action).trim() : null } : {}),
        ...(priority !== undefined ? { priority: priority ? String(priority).trim() : null } : {}),
        ...(progressStatus !== undefined
          ? { progressStatus: String(progressStatus || "Belum Dimulai").trim() }
          : {}),
        ...(targetCompletion !== undefined
          ? { targetCompletion: targetCompletion ? String(targetCompletion).trim() : null }
          : {}),
        ...(gmapsInput !== undefined
          ? { gmapsInput: gmapsInput ? String(gmapsInput).trim() : null }
          : {}),
        ...(bhumiUrl !== undefined ? { bhumiUrl: normalizeBhumiUrl(bhumiUrl) } : {}),
        ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_LAND_ASSET",
        entityType: "LAND_ASSET",
        entityId: updated.id,
        details: `Memperbarui data/peta asset tanah "${updated.name}" (${updated.location || "-"})`,
      },
    });

    return NextResponse.json({
      message: "Data asset tanah berhasil diperbarui.",
      data: updated,
    });
  } catch (error: any) {
    console.error("Error PATCH land-assets:", error);
    return NextResponse.json(
      { message: "Gagal memperbarui data asset tanah.", error: error.message },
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
  if (user.role !== "SUPERADMIN") {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya Superadmin yang dapat menghapus asset tanah." },
      { status: 403 }
    );
  }

  try {
    const existing = await prisma.landAsset.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ message: "Asset tanah tidak ditemukan." }, { status: 404 });
    }

    await prisma.landAsset.delete({ where: { id: params.id } });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "DELETE_LAND_ASSET",
        entityType: "LAND_ASSET",
        entityId: existing.id,
        details: `Superadmin menghapus asset tanah "${existing.name}" (${existing.location || "-"})`,
      },
    });

    return NextResponse.json({ message: "Asset tanah berhasil dihapus." });
  } catch (error: any) {
    console.error("Error DELETE land-assets:", error);
    return NextResponse.json(
      { message: "Gagal menghapus asset tanah.", error: error.message },
      { status: 500 }
    );
  }
}
