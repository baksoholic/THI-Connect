import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { INITIAL_LAND_ASSETS } from "@/lib/landAssetSeed";
import { normalizeBhumiUrl } from "@/lib/landAssetMap";
import { sanitizeExternalUrl } from "@/lib/security";
import { SessionUser } from "@/types";

export const dynamic = "force-dynamic";

const ALLOWED_LAND_ASSET_ROLES = ["SUPERADMIN", "YAYASAN"];

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Otorisasi diperlukan." }, { status: 401 });
  }

  const user = session.user as SessionUser;
  if (!ALLOWED_LAND_ASSET_ROLES.includes(user.role)) {
    return NextResponse.json(
      { message: "Akses ditolak: Modul Peta Asset Tanah hanya dapat diakses oleh pengguna Yayasan." },
      { status: 403 }
    );
  }

  try {
    // Auto-seed 31 data awal Asset Tanah Yayasan jika tabel masih kosong
    const count = await prisma.landAsset.count();
    if (count === 0) {
      await prisma.landAsset.createMany({
        data: INITIAL_LAND_ASSETS.map((item) => ({
          ...item,
          ownershipStatus: item.ownershipStatus || null,
          ownershipNumber: item.ownershipNumber || null,
          scanDocumentName: item.scanDocumentName || null,
          scanDocumentUrl: item.scanDocumentUrl || null,
          action: item.action || null,
          priority: item.priority || null,
          targetCompletion: item.targetCompletion || null,
        })),
      });
    }

    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const locationFilter = (searchParams.get("location") || "").trim();
    const ownershipFilter = (searchParams.get("ownershipStatus") || "").trim();
    const progressFilter = (searchParams.get("progressStatus") || "").trim();
    const priorityFilter = (searchParams.get("priority") || "").trim();

    const allAssets = await prisma.landAsset.findMany({
      orderBy: [{ assetNumber: "asc" }, { createdAt: "asc" }],
    });

    const filteredAssets = allAssets.filter((item) => {
      if (search) {
        const hay = [
          item.name,
          item.location || "",
          item.ownershipStatus || "",
          item.ownershipNumber || "",
          item.action || "",
          item.scanDocumentName || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (locationFilter && (item.location || "") !== locationFilter) return false;
      if (ownershipFilter && (item.ownershipStatus || "") !== ownershipFilter) return false;
      if (progressFilter && item.progressStatus !== progressFilter) return false;
      if (priorityFilter && (item.priority || "") !== priorityFilter) return false;
      return true;
    });

    // Hitung ringkasan berdasarkan seluruh aset (sesuai tabel rekap di Excel)
    const locationMap = new Map<string, { location: string; areaSqm: number; count: number }>();
    const ownershipMap = new Map<string, { status: string; areaSqm: number; count: number }>();

    let totalAreaSqm = 0;
    let mappedCount = 0;

    for (const a of allAssets) {
      const area = a.areaSqm || 0;
      totalAreaSqm += area;
      if (a.gmapsInput || a.bhumiUrl) mappedCount += 1;

      const locKey = a.location?.trim() || "Belum Ditentukan";
      const locEntry = locationMap.get(locKey) || { location: locKey, areaSqm: 0, count: 0 };
      locEntry.areaSqm += area;
      locEntry.count += 1;
      locationMap.set(locKey, locEntry);

      const ownKey = a.ownershipStatus?.trim() || "Belum Ada Status";
      const ownEntry = ownershipMap.get(ownKey) || { status: ownKey, areaSqm: 0, count: 0 };
      ownEntry.areaSqm += area;
      ownEntry.count += 1;
      ownershipMap.set(ownKey, ownEntry);
    }

    return NextResponse.json({
      data: filteredAssets,
      summary: {
        totalCount: allAssets.length,
        totalAreaSqm,
        mappedCount,
        byLocation: Array.from(locationMap.values()),
        byOwnership: Array.from(ownershipMap.values()),
      },
    });
  } catch (error: any) {
    console.error("Error GET land-assets:", error);
    return NextResponse.json(
      { message: "Gagal memuat data asset tanah.", error: error.message },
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
  if (!ALLOWED_LAND_ASSET_ROLES.includes(user.role)) {
    return NextResponse.json(
      { message: "Akses ditolak: Hanya pengguna Yayasan atau Superadmin yang dapat menambah asset tanah." },
      { status: 403 }
    );
  }

  try {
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

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ message: "Nama asset wajib diisi." }, { status: 400 });
    }

    const maxRow = await prisma.landAsset.aggregate({ _max: { assetNumber: true } });
    const nextNumber =
      assetNumber !== undefined && assetNumber !== null && assetNumber !== ""
        ? Number(assetNumber)
        : (maxRow._max.assetNumber || 0) + 1;

    const created = await prisma.landAsset.create({
      data: {
        assetNumber: Number.isFinite(nextNumber) ? nextNumber : null,
        name: name.trim(),
        assetType: (assetType || "Tanah").trim(),
        location: location ? String(location).trim() : null,
        areaSqm: areaSqm !== undefined && areaSqm !== null && areaSqm !== "" ? Number(areaSqm) : null,
        valuation:
          valuation !== undefined && valuation !== null && valuation !== "" ? Number(valuation) : null,
        ownershipStatus: ownershipStatus ? String(ownershipStatus).trim() : null,
        ownershipNumber: ownershipNumber ? String(ownershipNumber).trim() : null,
        scanDocumentName: scanDocumentName ? String(scanDocumentName).trim() : null,
        scanDocumentUrl: scanDocumentUrl ? sanitizeExternalUrl(String(scanDocumentUrl)) : null,
        action: action ? String(action).trim() : null,
        priority: priority ? String(priority).trim() : null,
        progressStatus: progressStatus ? String(progressStatus).trim() : "Belum Dimulai",
        targetCompletion: targetCompletion ? String(targetCompletion).trim() : null,
        gmapsInput: gmapsInput ? String(gmapsInput).trim() : null,
        bhumiUrl: normalizeBhumiUrl(bhumiUrl),
        notes: notes ? String(notes).trim() : null,
        createdById: user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "CREATE_LAND_ASSET",
        entityType: "LAND_ASSET",
        entityId: created.id,
        details: `Menambahkan asset tanah "${created.name}" (${created.location || "-"}, ${created.areaSqm || 0} m²)`,
      },
    });

    return NextResponse.json(
      { message: "Asset tanah berhasil ditambahkan.", data: created },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error POST land-assets:", error);
    return NextResponse.json(
      { message: "Gagal menambahkan asset tanah.", error: error.message },
      { status: 500 }
    );
  }
}
