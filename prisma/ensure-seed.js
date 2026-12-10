const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function ensureSeed() {
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('Database kosong terdeteksi. Menjalankan seeding awal THI CONNECT...');
      await prisma.$disconnect();
      require('./seed.js');
    } else {
      console.log(`Database sudah berisi ${userCount} pengguna. Melewati auto-seed.`);
      await prisma.$disconnect();
    }
  } catch (err) {
    console.error('Gagal memeriksa auto-seed:', err);
    await prisma.$disconnect();
    process.exit(0);
  }
}

ensureSeed();
