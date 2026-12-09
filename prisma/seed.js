const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database YPI Tunas Harapan Ilahi...');

  // 1. Roles
  const roles = [
    { name: 'SUPERADMIN', description: 'Pengelola penuh sistem, hak akses user, dan persetujuan akhir dokumen' },
    { name: 'YAYASAN', description: 'Pimpinan & pengawas yayasan, hak akses Read-Only global seluruh dokumen' },
    { name: 'KEPALA_UNIT', description: 'Pimpinan unit sekolah (TK, SD, SMP, SMA)' },
    { name: 'KEPALA_BIDANG', description: 'Pimpinan divisi/bidang yayasan (Keuangan, SDM, Sarpras)' },
  ];

  const roleMap = {};
  for (const r of roles) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    });
    roleMap[r.name] = role.id;
  }

  // 2. Units
  const units = [
    { code: 'TK', name: 'Unit TK Islam Tunas Harapan Ilahi', category: 'UNIT' },
    { code: 'SD', name: 'Unit SD Islam Tunas Harapan Ilahi', category: 'UNIT' },
    { code: 'SMP', name: 'Unit SMP Islam Tunas Harapan Ilahi', category: 'UNIT' },
    { code: 'SMA', name: 'Unit SMA Islam Tunas Harapan Ilahi', category: 'UNIT' },
    { code: 'KEU', name: 'Bidang Keuangan & Anggaran', category: 'BIDANG' },
    { code: 'SDM', name: 'Bidang Kepegawaian & SDM', category: 'BIDANG' },
    { code: 'SARPRAS', name: 'Bidang Sarana & Prasarana', category: 'BIDANG' },
    { code: 'YAYASAN', name: 'Sekretariat Utama Yayasan', category: 'BIDANG' },
  ];

  const unitMap = {};
  for (const u of units) {
    const unit = await prisma.unit.upsert({
      where: { code: u.code },
      update: {},
      create: u,
    });
    unitMap[u.code] = unit.id;
  }

  // 3. Default Demo Users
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
      name: 'Pembina & Pengurus Yayasan',
      email: 'yayasan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['YAYASAN'],
      unitId: unitMap['YAYASAN'],
      isEmailVerified: true,
    },
    {
      name: 'Ahmad Zaki, S.Pd (Kepala SD)',
      email: 'kepala.sd@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_UNIT'],
      unitId: unitMap['SD'],
      isEmailVerified: true,
    },
    {
      name: 'Drs. H. Mulyadi, M.Pd (Kepala SMP)',
      email: 'kepala.smp@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_UNIT'],
      unitId: unitMap['SMP'],
      isEmailVerified: true,
    },
    {
      name: 'Hj. Siti Rahma, S.E., M.Ak (Kabid Keuangan)',
      email: 'kabid.keuangan@tunasharapanilahi.sch.id',
      passwordHash,
      roleId: roleMap['KEPALA_BIDANG'],
      unitId: unitMap['KEU'],
      isEmailVerified: true,
    },
  ];

  for (const u of demoUsers) {
    await prisma.user.upsert({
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
  }

  console.log('Seeding selesai! 4 Role, 8 Unit, dan 5 Akun Demo berhasil dibuat.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
