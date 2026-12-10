const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database YPI Tunas Harapan Ilahi (Persuratan & KPI Tracking)...');

  // 1. 6 Roles (RBAC)
  const roles = [
    { name: 'SUPERADMIN', description: 'Pengelola penuh sistem, hak akses user, master KPI, dan persetujuan akhir' },
    { name: 'YAYASAN', description: 'Pengurus Yayasan / BPH - Akses Executive Dashboard, Arsip Global, & Laporan' },
    { name: 'KEPALA_BIDANG', description: 'Pimpinan Bidang Yayasan - Kelola KPI bidang, realisasi, & evaluasi' },
    { name: 'KEPALA_UNIT', description: 'Pimpinan Unit Sekolah - Kelola KPI unit, realisasi, & evaluasi' },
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

  // 2. Struktur Organisasi Yayasan, Bidang, Satgas & 10 Unit Sekolah (Section C)
  const yayasanRoot = await prisma.unit.upsert({
    where: { code: 'YAYASAN' },
    update: { name: 'Pengurus Yayasan / BPH YPI THI', category: 'YAYASAN' },
    create: { code: 'YAYASAN', name: 'Pengurus Yayasan / BPH YPI THI', category: 'YAYASAN' },
  });

  const unitsData = [
    // Bidang & Satgas
    { code: 'BID_PENDIDIKAN', name: 'Bidang Pendidikan', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_SDM', name: 'Bidang SDM & Kerumahtanggaan', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_KEUANGAN', name: 'Bidang Keuangan', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'BID_SARPRAS', name: 'Bidang Sarana dan Prasarana', category: 'BIDANG', parentId: yayasanRoot.id },
    { code: 'SATGAS_MONEV', name: 'Satgas Monitoring, Evaluasi & Mutu', category: 'SATGAS', parentId: yayasanRoot.id },
    // 10 Unit Sekolah
    { code: 'TKIT_CIPONDOH', name: 'TKIT THI Cipondoh', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_CIPONDOH', name: 'SDIT THI Cipondoh', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMPIT_CIPONDOH', name: 'SMPIT THI Cipondoh', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMAIT_CIPONDOH', name: 'SMAIT THI Cipondoh', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMPI_DI_SERANG', name: 'SMPI Darul Ishlah Serang', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'MA_DI_SERANG', name: 'MA Darul Ishlah Serang', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_MOTHI_SEPATAN', name: 'SDIT MOTHI Sepatan', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SMPIT_HATHI_SEPATAN', name: 'SMPIT HATHI Sepatan', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'SDIT_BAITHI_BUARAN', name: 'SDIT BAITHI Buaran', category: 'UNIT', parentId: yayasanRoot.id },
    { code: 'RA_HK_CIPONDOH', name: 'RA Husnul Khotimah Cipondoh', category: 'UNIT', parentId: yayasanRoot.id },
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

  // 3. Demo Users
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const demoUsers = [
    {
      name: 'Administrator Yayasan',
      email: 'superadmin@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['SUPERADMIN'],
      unitId: unitMap['YAYASAN'],
      isEmailVerified: true,
    },
    {
      name: 'Pengurus Yayasan / BPH',
      email: 'yayasan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      isEmailVerified: true,
    },
    {
      name: 'Ahmad Zaki, S.Pd (Kepala SDIT Cipondoh)',
      email: 'kepala.sd@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_UNIT'],
      unitId: unitMap['SDIT_CIPONDOH'],
      isEmailVerified: true,
    },
    {
      name: 'Drs. H. Mulyadi, M.Pd (Kepala SMPIT Cipondoh)',
      email: 'kepala.smp@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_UNIT'],
      unitId: unitMap['SMPIT_CIPONDOH'],
      isEmailVerified: true,
    },
    {
      name: 'Hj. Siti Rahma, S.E., M.Ak (Kabid Keuangan)',
      email: 'kabid.keuangan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_BIDANG'],
      unitId: unitMap['BID_KEUANGAN'],
      isEmailVerified: true,
    },
    {
      name: 'Ust. Hendra Wijaya, M.Pd (Kabid Pendidikan)',
      email: 'kabid.pendidikan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_BIDANG'],
      unitId: unitMap['BID_PENDIDIKAN'],
      isEmailVerified: true,
    },
    {
      name: 'Tim Satgas Monev & Mutu',
      email: 'monev@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['REVIEWER'],
      unitId: unitMap['SATGAS_MONEV'],
      isEmailVerified: true,
    },
    {
      name: 'Staf PIC KPI SDIT',
      email: 'pic.sd@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['PIC_KPI'],
      unitId: unitMap['SDIT_CIPONDOH'],
      isEmailVerified: true,
    },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    const created = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        passwordHash: u.passwordHash,
        roleId: u.roleId,
        unitId: u.unitId,
        isEmailVerified: u.isEmailVerified,
      },
      create: u,
    });
    userMap[u.email] = created.id;
  }

  // 4. Periode Penilaian Tahun Pelajaran 2026/2027 (Juli 2026 - Juni 2027)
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

  // 5. Delapan Perspektif Strategis (Section G)
  const perspectives = [
    { code: 'LEADERSHIP', name: 'Leadership', description: 'Kepemimpinan transformasional, tata kelola, dan budaya mutu', sortOrder: 1 },
    { code: 'LEARNING', name: 'Learning', description: 'Kualitas pembelajaran, kurikulum, dan prestasi akademik siswa', sortOrder: 2 },
    { code: 'QURAN_CHARACTER', name: 'Quran & Character', description: 'Tahfidz Al-Quran, adab, dan pembinaan karakter islami', sortOrder: 3 },
    { code: 'HUMAN_CAPITAL', name: 'Human Capital', description: 'Kompetensi guru/pegawai, sertifikasi, dan kesejahteraan SDM', sortOrder: 4 },
    { code: 'QUALITY_SYSTEM', name: 'Quality & System', description: 'Standar operasional prosedur (SOP), akreditasi, dan audit mutu', sortOrder: 5 },
    { code: 'DIGITAL', name: 'Digital', description: 'Digitalisasi layanan pendidikan, HRIS, dan tata kelola persuratan', sortOrder: 6 },
    { code: 'FINANCIAL', name: 'Financial Sustainability', description: 'Kemandirian finansial, efisiensi anggaran, dan akuntabilitas keuangan', sortOrder: 7 },
    { code: 'GROWTH', name: 'Growth & Partnership', description: 'Pertumbuhan jumlah siswa, ekspansi unit, dan kemitraan eksternal', sortOrder: 8 },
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

  // 6. Kategori KPI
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

  // 7. Sample Indikator KPI untuk Tahun Pelajaran 2026/2027 (Total bobot proporsional & realistis)
  const sampleIndicators = [
    {
      code: 'KPI-EDU-01',
      name: 'Persentase Ketuntasan Target Hafalan Al-Quran Siswa',
      description: 'Persentase siswa yang mencapai target juz/surat sesuai jenjang kelas',
      periodId: period2627.id,
      perspectiveId: perspMap['QURAN_CHARACTER'],
      categoryId: catMap['Keagamaan & Tahfidz'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['SDIT_CIPONDOH'],
      picId: userMap['pic.sd@tunasharapanilahi.sch.id'],
      measurementUnit: '%',
      annualTarget: 90,
      q1Target: 80,
      q2Target: 85,
      q3Target: 88,
      q4Target: 90,
      weight: 25,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      calculationMethod: '(Jumlah siswa tuntas tahfidz / Total siswa) x 100%',
      dataSource: 'Buku Mutabaah Tahfidz Unit',
      strategicLevel: 'ATP_UNIT',
    },
    {
      code: 'KPI-EDU-02',
      name: 'Rata-rata Nilai Asesmen Literasi & Numerasi Unit',
      description: 'Skor rata-rata asesmen standar mutu pembelajaran tingkat unit',
      periodId: period2627.id,
      perspectiveId: perspMap['LEARNING'],
      categoryId: catMap['Akademik & Kurikulum'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['SMPIT_CIPONDOH'],
      picId: userMap['kepala.smp@tunasharapanilahi.sch.id'],
      measurementUnit: 'Skor',
      annualTarget: 85,
      q1Target: 78,
      q2Target: 80,
      q3Target: 83,
      q4Target: 85,
      weight: 20,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      calculationMethod: 'Rata-rata nilai evaluasi tengah & akhir semester',
      dataSource: 'Sistem Informasi Akademik',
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
      picId: userMap['kabid.keuangan@tunasharapanilahi.sch.id'],
      measurementUnit: 'Hari',
      annualTarget: 2,
      q1Target: 2,
      q2Target: 2,
      q3Target: 1,
      q4Target: 1,
      weight: 20,
      indicatorType: 'LOWER_IS_BETTER',
      direction: 'NEGATIVE',
      calculationMethod: 'Total hari keterlambatan rata-rata per triwulan',
      dataSource: 'Rekap Sistem Keuangan & Persuratan',
      strategicLevel: 'ATP_BIDANG',
    },
    {
      code: 'KPI-SDM-01',
      name: 'Tingkat Kehadiran & Kedisiplinan Guru/Pegawai',
      description: 'Persentase kehadiran tepat waktu guru dan tenaga kependidikan',
      periodId: period2627.id,
      perspectiveId: perspMap['HUMAN_CAPITAL'],
      categoryId: catMap['SDM & Pengembangan Guru'],
      bidangId: unitMap['BID_SDM'],
      unitId: unitMap['SDIT_CIPONDOH'],
      picId: userMap['kepala.sd@tunasharapanilahi.sch.id'],
      measurementUnit: '%',
      annualTarget: 96,
      q1Target: 95,
      q2Target: 95,
      q3Target: 96,
      q4Target: 96,
      weight: 15,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      calculationMethod: '(Hari hadir tepat waktu / Total hari kerja) x 100%',
      dataSource: 'Aplikasi HRIS (guru-manager-pro)',
      strategicLevel: 'ETBSC',
    },
    {
      code: 'KPI-DIG-01',
      name: 'Implementasi Digitalisasi Tata Kelola Persuratan & Arsip',
      description: 'Tahapan milestone adopsi persuratan digital dan repositori cloud yayasan',
      periodId: period2627.id,
      perspectiveId: perspMap['DIGITAL'],
      categoryId: catMap['Tata Kelola & Mutu'],
      bidangId: unitMap['SATGAS_MONEV'],
      unitId: unitMap['YAYASAN'],
      picId: userMap['monev@tunasharapanilahi.sch.id'],
      measurementUnit: 'Tahap',
      annualTarget: 4,
      q1Target: 1,
      q2Target: 2,
      q3Target: 3,
      q4Target: 4,
      weight: 10,
      indicatorType: 'MILESTONE',
      direction: 'POSITIVE',
      calculationMethod: 'Jumlah milestone selesai dari 4 tahap',
      dataSource: 'THI-Connect & Google Drive Yayasan',
      strategicLevel: 'STA',
    },
    {
      code: 'KPI-GRW-01',
      name: 'Pencapaian Target PPDB Tahun Pelajaran Baru',
      description: 'Persentase pemenuhan kuota siswa baru di seluruh unit sekolah',
      periodId: period2627.id,
      perspectiveId: perspMap['GROWTH'],
      categoryId: catMap['PPDB & Kemitraan'],
      bidangId: unitMap['BID_PENDIDIKAN'],
      unitId: unitMap['TKIT_CIPONDOH'],
      picId: userMap['kabid.pendidikan@tunasharapanilahi.sch.id'],
      measurementUnit: '%',
      annualTarget: 100,
      q1Target: 40,
      q2Target: 65,
      q3Target: 85,
      q4Target: 100,
      weight: 10,
      indicatorType: 'HIGHER_IS_BETTER',
      direction: 'POSITIVE',
      calculationMethod: '(Jumlah pendaftar daftar ulang / Kuota target) x 100%',
      dataSource: 'Panitia PPDB Yayasan',
      strategicLevel: 'ROADMAP_2035',
    },
  ];

  const kpiMap = {};
  for (const ind of sampleIndicators) {
    const created = await prisma.kpiIndicator.upsert({
      where: { code_periodId: { code: ind.code, periodId: ind.periodId } },
      update: ind,
      create: ind,
    });
    kpiMap[ind.code] = created;
  }

  // 8. Sample Realisasi Triwulan 1 (Q1) agar Dashboard Eksekutif langsung menampilkan grafik & skor aktual
  const q1Samples = [
    { code: 'KPI-EDU-01', val: 82, pct: 102.5, score: 25, color: 'GREEN', wf: 'APPROVED', note: 'Target tahfidz Q1 terlampaui di kelas 4-6.' },
    { code: 'KPI-EDU-02', val: 76, pct: 97.44, score: 19.49, color: 'GREEN', wf: 'REVIEWED', note: 'Asesmen diagnostik awal semester berjalan baik.' },
    { code: 'KPI-KEU-01', val: 2, pct: 100, score: 20, color: 'GREEN', wf: 'APPROVED', note: 'Seluruh laporan keuangan masuk tepat waktu.' },
    { code: 'KPI-SDM-01', val: 88, pct: 92.63, score: 13.89, color: 'YELLOW', wf: 'SUBMITTED', note: 'Ada beberapa keterlambatan di awal tahun ajaran.' },
    { code: 'KPI-DIG-01', val: 1, pct: 100, score: 10, color: 'GREEN', wf: 'APPROVED', note: 'Tahap 1 integrasi THI-Connect & HRIS selesai.' },
    { code: 'KPI-GRW-01', val: 25, pct: 62.5, score: 6.25, color: 'RED', wf: 'DRAFT', note: 'Promosi PPDB gelombang dini perlu ditingkatkan.' },
  ];

  for (const s of q1Samples) {
    const ind = kpiMap[s.code];
    if (!ind) continue;
    await prisma.kpiRealization.upsert({
      where: {
        indicatorId_periodId_quarter: {
          indicatorId: ind.id,
          periodId: period2627.id,
          quarter: 1,
        },
      },
      update: {},
      create: {
        indicatorId: ind.id,
        periodId: period2627.id,
        quarter: 1,
        targetValue: ind.q1Target,
        realizationValue: s.val,
        achievementPct: s.pct,
        weightedScore: s.score,
        statusColor: s.color,
        workflowStatus: s.wf,
        achievementNote: s.note,
        submittedById: ind.picId,
        submittedAt: new Date(),
      },
    });
  }

  // 9. Sample Program Kerja
  const existingProg = await prisma.workProgram.findFirst({
    where: { name: 'Program Akselerasi Tahfidz & Munaqosyah', periodId: period2627.id },
  });
  if (!existingProg && kpiMap['KPI-EDU-01']) {
    await prisma.workProgram.create({
      data: {
        name: 'Program Akselerasi Tahfidz & Munaqosyah',
        objective: 'Meningkatkan capaian hafalan Al-Quran siswa minimal 1 juz per tahun',
        successIndicator: '90% siswa lulus munaqosyah sesuai target jenjang',
        target: '90% Ketuntasan',
        timeline: 'Juli 2026 - Juni 2027',
        budget: 25000000,
        status: 'IN_PROGRESS',
        realizationPct: 45,
        unitId: unitMap['SDIT_CIPONDOH'],
        periodId: period2627.id,
        picId: userMap['kepala.sd@tunasharapanilahi.sch.id'],
        kpis: {
          create: [{ indicatorId: kpiMap['KPI-EDU-01'].id }],
        },
      },
    });
  }

  console.log('Seeding selesai! 6 Role, 16 Struktur Organisasi, 8 Perspektif, Periode 2026/2027, 6 KPI, & Program Kerja siap.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
