export type RoleType =
  | "SUPERADMIN"
  | "YAYASAN"
  | "KEPALA_UNIT"
  | "KEPALA_BIDANG"
  | "PIC_KPI"
  | "REVIEWER";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: RoleType;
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

export type DocumentStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";

export interface DocumentItem {
  id: string;
  documentNumber: string;
  title: string;
  category: string;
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
}
