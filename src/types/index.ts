export type RoleType =
  | "SUPERADMIN"
  | "YAYASAN"
  | "KEPALA_UNIT"
  | "KEPALA_BIDANG"
  | "STAFF_TU"
  | "PIC_KPI"
  | "REVIEWER";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  subRole?: string | null;
  mustChangePassword?: boolean;
  unitId?: string | null;
  unitCode?: string | null;
  unitName?: string | null;
  avatarUrl?: string | null;
}

export type DocumentCategory =
  | "SURAT_MASUK"
  | "SURAT_KELUAR"
  | "LAPORAN_BULANAN"
  | "LAPORAN_KEUANGAN"
  | "LAPORAN_KEGIATAN"
  | "PROPOSAL"
  | "LAINNYA";

export type DocumentStatus = "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED";

export interface DocumentItem {
  id: string;
  documentNumber: string;
  title: string;
  description?: string | null;
  category: string;
  mainCategory?: string | null;
  subCategory?: string | null;
  letterTypeCode?: string | null;
  letterTypeAbbr?: string | null;
  numberingMode?: string | null;
  sequenceNumber?: number | null;
  reportPeriod?: string | null;
  documentYear?: number | null;
  documentDate?: Date | string | null;
  scope?: string;
  isPublic?: boolean;
  originalFilename: string;
  storedFilename: string;
  gdriveFileId: string;
  gdriveWebViewLink: string;
  gdriveDownloadLink: string;
  mimeType: string;
  fileSizeBytes: number;
  uploaderId: string;
  unitId: string;
  status: DocumentStatus;
  approvedById?: string | null;
  approvedAt?: Date | string | null;
  approvalNotes?: string | null;
  createdAt: Date | string;
  uploader?: {
    id: string;
    name: string;
    email: string;
  };
  approver?: {
    id: string;
    name: string;
  } | null;
  unit?: {
    id: string;
    code: string;
    name: string;
    category?: string;
    parentId?: string | null;
  };
  accesses?: Array<{
    id: string;
    userId: string;
    isReceived: boolean;
    receivedAt?: Date | string | null;
    user?: {
      id: string;
      name: string;
      email: string;
    };
  }>;
  approvalSteps?: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    approverRole: string;
    approverSubRole?: string | null;
    approverUserId?: string | null;
    status: string;
    notes?: string | null;
    actedAt?: Date | string | null;
    approver?: { id: string; name: string } | null;
  }>;
  deleteRequests?: Array<{
    id: string;
    documentId: string;
    requesterId: string;
    reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | string;
    reviewedById?: string | null;
    reviewNotes?: string | null;
    reviewedAt?: Date | string | null;
    createdAt: Date | string;
    requester?: { id: string; name: string; email: string };
    reviewer?: { id: string; name: string } | null;
  }>;
}
