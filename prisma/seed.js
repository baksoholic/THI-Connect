const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database THI CONNECT (Persuratan, Approval Berjenjang & KPI Tracking)...');

  // 1. Roles (RBAC)
  const roles = [
    { name: 'SUPERADMIN', description: 'Super Admin - Akses penuh seluruh fitur, setting, pengguna, master KPI & input KPI' },
    { name: 'YAYASAN', description: 'Pengurus Yayasan (Ketua, Bendahara, Sekretaris) - Akses semua dokumen, approval, & lihat KPI' },
    { name: 'KEPALA_BIDANG', description: 'Kepala Bidang (Pendidikan, Keuangan, Sarpras, Bisnis) - Dokumen izin, KPI bidang & ajukan approval' },
    { name: 'KEPALA_UNIT', description: 'Kepala Unit Sekolah - Dokumen izin & KPI unit sendiri' },
    { name: 'STAFF_TU', description: 'Staff TU Unit - Kelola dokumen internal unit (penomoran terpisah), tanpa akses KPI' },
    { name: 'PIC_KPI', description: 'Penanggung jawab input realisasi indikator KPI' },
    { name: 'REVIEWER', description: 'Satgas Monev / Tim Monitoring - Review dan verifikasi realisasi KPI' },
  ];

  const roleMap = {};
  for (const r of roles) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
    roleMap[r.name] = role.id;
  }

  // 2. Struktur Organisasi Yayasan, 4 Bidang, Satgas & 8 Unit Sekolah
  const yayasanRoot = await prisma.unit.upsert({
    where: { code: 'YAYASAN' },
    update: { name: 'Pengurus Yayasan / BPH YPI THI', category: 'YAYASAN' },
    create: { code: 'YAYASAN', name: 'Pengurus Yayasan / BPH YPI THI', category: 'YAYASAN' },
  });

  const unitsData = [
    // 4 Bidang + Satgas
    { code: 'BID_PENDIDIKAN', name: 'Bidang Pendidikan', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_KEUANGAN', name: 'Bidang Keuangan', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_SARPRAS', name: 'Bidang Sarana & Prasarana', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_BISNIS', name: 'Bidang Bisnis', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'SATGAS_MONEV', name: 'Satgas Monitoring, Evaluasi & Mutu', category: 'SATGAS', parentId: yayasanRoot.id },
    // 8 Unit Sekolah
    { code: 'TKIT_THI', name: 'TKIT THI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_THI', name: 'SDIT THI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMPIT_THI', name: 'SMPIT THI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMAIT_THI', name: 'SMAIT THI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'RA_HK', name: 'RA Husnul Khotimah', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_MOTHI', name: 'SDIT MOTHI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMPIT_HATHI', name: 'SMPIT HATHI', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_BAITHI', name: 'SDIT BAITHI', category: 'UNIT', parentId: yayasanRoot.id },
  ];

  const unitMap = { YAYASAN: yayasanRoot.id };
  for (const u of unitsData) {
    const unit = await prisma.unit.upsert({
      where: { code: u.code },
      update: { name: u.name, category: u.category, parentId: u.parentId },
      create: u,
    });
    unitMap[u.code] = unit.id;
  }

  // 3. Default Superadmin & Akun Pengurus Yayasan / Unit
  const defaultSuperAdminHash = await bcrypt.hash('J4ngan lupa', 10);
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const primaryAdmin = await prisma.user.upsert({
    where: { email: 'ypitunasharapanilahi@gmail.com' },
    update: {
      roleId: roleMap['SUPERADMIN'],
      unitId: unitMap['YAYASAN'],
      isEmailVerified: true,
      isActive: true,
    },
    create: {
      name: 'Super Admin YPI THI',
      email: 'ypitunasharapanilahi@gmail.com',
      passwordHash: defaultSuperAdminHash,
      roleId: roleMap['SUPERADMIN'],
      unitId: unitMap['YAYASAN'],
      isEmailVerified: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  const demoUsers = [
    {
      name: 'Ketua Yayasan YPI THI',
      email: 'ketua.yayasan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'KETUA',
      position: 'Ketua Yayasan',
      isEmailVerified: true,
    },
    {
      name: 'Bendahara Yayasan YPI THI',
      email: 'bendahara.yayasan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'BENDAHARA',
      position: 'Bendahara Yayasan',
      isEmailVerified: true,
    },
    {
      name: 'Sekretaris Yayasan YPI THI',
      email: 'sekretaris.yayasan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      subRole: 'SEKRETARIS',
      position: 'Sekretaris Yayasan',
      isEmailVerified: true,
    },
  ];

  // Hapus akun demo fiktif jika sebelumnya pernah ter-seed
  const removedDemoEmails = [
    'kepala.sd@tunasharapanilahi.sch.id',
    'tu.sd@tunasharapanilahi.sch.id',
    'kabid.keuangan@tunasharapanilahi.sch.id',
    'kabid.pendidikan@tunasharapanilahi.sch.id',
  ];
  const removedUsers = await prisma.user.findMany({
    where: { email: { in: removedDemoEmails } },
    select: { id: true },
  });
  if (removedUsers.length > 0) {
    const removedIds = removedUsers.map((u) => u.id);
    await prisma.kpiIndicator.updateMany({
      where: { picId: { in: removedIds } },
      data: { picId: primaryAdmin.id },
    });
    await prisma.document.updateMany({
      where: { uploaderId: { in: removedIds } },
      data: { uploaderId: primaryAdmin.id },
    });
    await prisma.document.updateMany({
      where: { approvedById: { in: removedIds } },
      data: { approvedById: null },
    });
    await prisma.documentAccess.deleteMany({
      where: { userId: { in: removedIds } },
    });
    await prisma.documentApprovalStep.updateMany({
      where: { approverUserId: { in: removedIds } },
      data: { approverUserId: null },
    });
    await prisma.notification.deleteMany({
      where: { userId: { in: removedIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: removedIds } },
    });
  }

  const userMap = { 'ypitunasharapanilahi@gmail.com': primaryAdmin.id };
  for (const u of demoUsers) {
    const created = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        roleId: u.roleId,
        unitId: u.unitId,
        subRole: u.subRole || null,
        position: u.position || null,
        isEmailVerified: true,
      },
      create: u,
    });
    userMap[u.email] = created.id;
  }

  // 4. Default Alur Persetujuan Berjenjang (Approval Flow)
  const defaultFlows = [
    { documentCategory: 'PROPOSAL', stepOrder: 1, stepName: 'Verifikasi Kepala Bidang', approverRole: 'KEPALA_BIDANG', approverSubRole: null },
    { documentCategory: 'PROPOSAL', stepOrder: 2, stepName: 'Persetujuan Sekretaris Yayasan', approverRole: 'YAYASAN', approverSubRole: 'SEKRETARIS' },
    { documentCategory: 'PROPOSAL', stepOrder: 3, stepName: 'Approval Ketua Yayasan', approverRole: 'YAYASAN', approverSubRole: 'KETUA' },
    { documentCategory: 'LAPORAN_KEUANGAN', stepOrder: 1, stepName: 'Verifikasi Kabid Keuangan', approverRole: 'KEPALA_BIDANG', approverSubRole: null },
    { documentCategory: 'LAPORAN_KEUANGAN', stepOrder: 2, stepName: 'Approval Bendahara Yayasan', approverRole: 'YAYASAN', approverSubRole: 'BENDAHARA' },
    { documentCategory: 'SURAT_MASUK', stepOrder: 1, stepName: 'Persetujuan Sekretaris Yayasan', approverRole: 'YAYASAN', approverSubRole: 'SEKRETARIS' },
  ];

  for (const f of defaultFlows) {
    const exists = await prisma.approvalFlow.findFirst({
      where: {
        documentCategory: f.documentCategory,
        stepName: f.stepName,
      },
    });
    if (!exists) {
      await prisma.approvalFlow.create({ data: f });
    }
  }

  // 5. Periode Penilaian Tahun Pelajaran 2026/2027 (Juli 2026 - Juni 2027)
  const period2627 = await prisma.academicPeriod.upsert({
    where: { name: '2026/2027' },
    update: { isActive: true },
    create: {
      name: '2026/2027',
      label: 'Tahun Pelajaran 2026/2027 (Juli 2026 – Juni 2027)',
      startDate: new Date('2026-07-01T00:00:00Z'),
      endDate: new Date('2027-06-30T23:59:59Z'),
      isActive: true,
    },
  });

  // 6. Empat Perspektif Balanced Scorecard (Financial, Customer, Internal Process, Learn & Growth)
  const perspectives = [
    { code: 'FINANCIAL', name: 'Financial', description: 'Keberlanjutan keuangan, efisiensi anggaran, dan akuntabilitas finansial', sortOrder: 1 },
    { code: 'CUSTOMER', name: 'Customer', description: 'Kepuasan siswa, orang tua, mitra, pertumbuhan PPDB, dan citra lembaga', sortOrder: 2 },
    { code: 'INTERNAL_PROCESS', name: 'Internal Process', description: 'Mutu pembelajaran, tahfidz & karakter, SOP, digitalisasi, dan tata kelola', sortOrder: 3 },
    { code: 'LEARN_GROWTH', name: 'Learn & Growth', description: 'Kompetensi SDM, kepemimpinan, pelatihan guru/pegawai, dan inovasi', sortOrder: 4 },
  ];

  const perspMap = {};
  for (const p of perspectives) {
    const created = await prisma.strategicPerspective.upsert({
      where: { code: p.code },
      update: { name: p.name, description: p.description, sortOrder: p.sortOrder },
      create: p,
    });
    perspMap[p.code] = created.id;
  }

  // Migrasi indikator lama (jika sebelumnya memakai 8 perspektif) ke 4 perspektif BSC lalu hapus perspektif lama
  const legacyPerspectiveMapping = {
    LEADERSHIP: 'LEARN_GROWTH',
    HUMAN_CAPITAL: 'LEARN_GROWTH',
    LEARNING: 'INTERNAL_PROCESS',
    QURAN_CHARACTER: 'INTERNAL_PROCESS',
    QUALITY_SYSTEM: 'INTERNAL_PROCESS',
    DIGITAL: 'INTERNAL_PROCESS',
    GROWTH: 'CUSTOMER',
  };
  for (const [oldCode, newCode] of Object.entries(legacyPerspectiveMapping)) {
    const oldPersp = await prisma.strategicPerspective.findUnique({ where: { code: oldCode } });
    if (oldPersp) {
      await prisma.kpiIndicator.updateMany({
        where: { perspectiveId: oldPersp.id },
        data: { perspectiveId: perspMap[newCode] },
      });
      await prisma.strategicPerspective.delete({ where: { id: oldPersp.id } });
    }
  }

  // 7. Kategori KPI
  const categories = [
    { name: 'Akademik & Kurikulum', description: 'Indikator mutu pembelajaran dan hasil belajar' },
    { name: 'Keagamaan & Tahfidz', description: 'Program Al-Quran dan pembentukan karakter islami' },
    { name: 'Tata Kelola & Mutu', description: 'Kepatuhan SOP, audit mutu, dan kepuasan pemangku kepentingan' },
    { name: 'SDM & Pengembangan Guru', description: 'Pelatihan, kehadiran, dan kinerja tenaga pendidik' },
    { name: 'Keuangan & Sarpras', description: 'Realisasi anggaran, efisiensi biaya, dan pemeliharaan fasilitas' },
    { name: 'PPDB & Kemitraan', description: 'Penerimaan peserta didik baru dan kerjasama eksternal' },
  ];

  const catMap = {};
  for (const c of categories) {
    const created = await prisma.kpiCategory.upsert({
      where: { name: c.name },
      update: { description: c.description },
      create: c,
    });
    catMap[c.name] = created.id;
  }

  // 8. Sample KPI Indicators
  const sampleIndicators = [
    {
      code: 'KPI-EDU-01',
      name: 'Persentase Ketuntasan Target Hafalan Al-Quran Siswa',
      description: 'Persentase siswa yang mencapai target juz/surat sesuai jenjang kelas',
      periodId: period2627.id,
      perspectiveId: perspMap['INTERNAL_PROCESS'],
      categoryId: catMap['Keagamaan & Tahfidz'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['SDIT_THI'],
      picId: userMap['ypitunasharapanilahi@gmail.com'],
      measurementUnit: '%',
      annualTarget: 90,
      q1Target: 80,
      q2Target: 85,
      q3Target: 88,
      q4Target: 90,
      weight: 20,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      strategicLevel: 'ATP_UNIT',
    },
    {
      code: 'KPI-KEU-01',
      name: 'Rasio Keterlambatan Pelaporan Keuangan Bulanan',
      description: 'Jumlah hari keterlambatan penyerahan laporan keuangan unit setelah tanggal 5',
      periodId: period2627.id,
      perspectiveId: perspMap['FINANCIAL'],
      categoryId: catMap['Keuangan & Sarpras'],
      bidangId: unitMap['BID_KEUANGAN'],
      unitId: unitMap['BID_KEUANGAN'],
      picId: userMap['ypitunasharapanilahi@gmail.com'],
      measurementUnit: 'Hari',
      annualTarget: 2,
      q1Target: 2,
      q2Target: 2,
      q3Target: 1,
      q4Target: 1,
      weight: 20,
      indicatorType: 'LOWER_IS_BETTER',
      direction: 'NEGATIVE',
      strategicLevel: 'ATP_BIDANG',
    },
    {
      code: 'KPI-DIG-01',
      name: 'Implementasi Digitalisasi Tata Kelola Persuratan & Arsip',
      description: 'Tahapan milestone adopsi persuratan digital dan repositori cloud yayasan',
      periodId: period2627.id,
      perspectiveId: perspMap['INTERNAL_PROCESS'],
      categoryId: catMap['Tata Kelola & Mutu'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['YAYASAN'],
      picId: userMap['ypitunasharapanilahi@gmail.com'],
      measurementUnit: 'Tahap',
      annualTarget: 4,
      q1Target: 1,
      q2Target: 2,
      q3Target: 3,
      q4Target: 4,
      weight: 20,
      indicatorType: 'MILESTONE',
      direction: 'POSITIVE',
      strategicLevel: 'STA',
    },
    {
      code: 'KPI-CUS-01',
      name: 'Indeks Kepuasan Orang Tua & Pencapaian Target PPDB',
      description: 'Persentase ketercapaian kuota PPDB dan kepuasan wali murid terhadap layanan sekolah',
      periodId: period2627.id,
      perspectiveId: perspMap['CUSTOMER'],
      categoryId: catMap['PPDB & Kemitraan'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['SDIT_THI'],
      picId: userMap['ypitunasharapanilahi@gmail.com'],
      measurementUnit: '%',
      annualTarget: 95,
      q1Target: 85,
      q2Target: 90,
      q3Target: 92,
      q4Target: 95,
      weight: 20,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      strategicLevel: 'ATP_UNIT',
    },
    {
      code: 'KPI-LRN-01',
      name: 'Realisasi Jam Pelatihan & Sertifikasi Guru/Tendik',
      description: 'Persentase guru dan tenaga kependidikan yang memenuhi standar kompetensi tahunan',
      periodId: period2627.id,
      perspectiveId: perspMap['LEARN_GROWTH'],
      categoryId: catMap['SDM & Pengembangan Guru'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['BID_PENDIDIKAN'],
      picId: userMap['ypitunasharapanilahi@gmail.com'],
      measurementUnit: '%',
      annualTarget: 100,
      q1Target: 75,
      q2Target: 85,
      q3Target: 95,
      q4Target: 100,
      weight: 20,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      strategicLevel: 'ATP_BIDANG',
    },
  ];

  for (const ind of sampleIndicators) {
    await prisma.kpiIndicator.upsert({
      where: { code_periodId: { code: ind.code, periodId: ind.periodId } },
      update: ind,
      create: ind,
    });
  }

  // 9. Sample Kalender Akademik TP 2026/2027
  const existingEventsCount = await prisma.academicEvent.count();
  if (existingEventsCount === 0) {
    const sampleEvents = [
      {
        title: 'Awal Tahun Pelajaran 2026/2027 & MPLS',
        description: 'Hari pertama masuk sekolah dan Masa Pengenalan Lingkungan Sekolah seluruh unit YPI THI.',
        category: 'KEGIATAN_AKADEMIK',
        startDate: new Date('2026-07-13T07:00:00Z'),
        endDate: new Date('2026-07-15T15:00:00Z'),
        periodId: period2627.id,
      },
      {
        title: 'HUT Kemerdekaan RI ke-81',
        description: 'Libur Nasional & Upacara Peringatan Kemerdekaan RI di lingkungan YPI THI.',
        category: 'LIBUR_NASIONAL',
        startDate: new Date('2026-08-17T00:00:00Z'),
        endDate: new Date('2026-08-17T23:59:59Z'),
        periodId: period2627.id,
      },
      {
        title: 'Penilaian Tengah Semester (PTS) Ganjil',
        description: 'Pelaksanaan asesmen sumatif tengah semester ganjil seluruh unit sekolah.',
        category: 'UJIAN_ASESMEN',
        startDate: new Date('2026-09-21T07:00:00Z'),
        endDate: new Date('2026-09-25T14:00:00Z'),
        periodId: period2627.id,
      },
      {
        title: 'Batas Input Realisasi KPI Triwulan 1',
        description: 'Batas akhir pelaporan realisasi KPI Triwulan 1 (Juli–September 2026) oleh Kepala Bidang & Unit.',
        category: 'DEADLINE_KPI',
        startDate: new Date('2026-10-05T08:00:00Z'),
        endDate: new Date('2026-10-05T17:00:00Z'),
        periodId: period2627.id,
      },
      {
        title: 'Rapat Koordinasi & Evaluasi Kinerja Yayasan',
        description: 'Quarterly Executive Review bersama Pengurus Yayasan, Kepala Bidang, dan Kepala Unit.',
        category: 'RAPAT_YAYASAN',
        startDate: new Date('2026-12-14T08:30:00Z'),
        endDate: new Date('2026-12-14T15:30:00Z'),
        periodId: period2627.id,
      },
      {
        title: 'Pembagian Rapor Semester Ganjil',
        description: 'Penerimaan laporan hasil belajar siswa semester ganjil TP 2026/2027.',
        category: 'RAPOR_WISUDA',
        startDate: new Date('2026-12-19T08:00:00Z'),
        endDate: new Date('2026-12-19T13:00:00Z'),
        periodId: period2627.id,
      },
      {
        title: 'Libur Semester Ganjil',
        description: 'Libur akhir semester ganjil bagi peserta didik.',
        category: 'LIBUR_SEKOLAH',
        startDate: new Date('2026-12-21T00:00:00Z'),
        endDate: new Date('2027-01-02T23:59:59Z'),
        periodId: period2627.id,
      },
      {
        title: 'Batas Input Realisasi KPI Triwulan 2',
        description: 'Batas akhir pelaporan realisasi KPI Triwulan 2 (Oktober–Desember 2026).',
        category: 'DEADLINE_KPI',
        startDate: new Date('2027-01-05T08:00:00Z'),
        endDate: new Date('2027-01-05T17:00:00Z'),
        periodId: period2627.id,
      },
    ];
    await prisma.academicEvent.createMany({ data: sampleEvents });
  }

  // 10. Master Tipe / Jenis Dokumen
  const defaultDocTypes = [
    { code: 'SURAT_MASUK', name: 'Surat Masuk', direction: 'MASUK', description: 'Surat resmi yang diterima dari pihak eksternal atau antar unit', sortOrder: 1 },
    { code: 'SURAT_KELUAR', name: 'Surat Keluar', direction: 'KELUAR', description: 'Surat resmi yang diterbitkan oleh unit atau yayasan', sortOrder: 2 },
    { code: 'APPROVAL', name: 'Approval / Pengajuan Persetujuan', direction: 'KELUAR', description: 'Dokumen pengajuan persetujuan resmi ke Pengurus Yayasan', sortOrder: 3 },
    { code: 'NOTULENSI', name: 'Notulensi Rapat', direction: 'BOTH', description: 'Catatan resmi hasil rapat koordinasi atau rapat yayasan', sortOrder: 4 },
    { code: 'LAPORAN_BULANAN', name: 'Laporan Bulanan', direction: 'MASUK', description: 'Laporan rutin bulanan unit kerja dan bidang', sortOrder: 5 },
    { code: 'LAPORAN_KEUANGAN', name: 'Laporan Keuangan', direction: 'MASUK', description: 'Laporan realisasi anggaran dan keuangan unit/yayasan', sortOrder: 6 },
    { code: 'LAPORAN_KEGIATAN', name: 'Laporan Kegiatan', direction: 'MASUK', description: 'Laporan pertanggungjawaban pelaksanaan kegiatan', sortOrder: 7 },
    { code: 'PROPOSAL', name: 'Proposal', direction: 'KELUAR', description: 'Proposal pengajuan program kerja atau kegiatan baru', sortOrder: 8 },
    { code: 'LAINNYA', name: 'Lainnya', direction: 'BOTH', description: 'Dokumen pendukung atau arsip umum lainnya', sortOrder: 9 },
  ];

  for (const dt of defaultDocTypes) {
    await prisma.documentType.upsert({
      where: { code: dt.code },
      update: { name: dt.name, description: dt.description, sortOrder: dt.sortOrder },
      create: dt,
    });
  }

  console.log('Seeding selesai! Default Superadmin: ypitunasharapanilahi@gmail.com');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
