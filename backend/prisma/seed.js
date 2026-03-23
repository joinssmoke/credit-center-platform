/**
 * seed.js — Засевает начальные данные в SQLite через Prisma.
 *
 * Создаёт администратора (если ещё нет).
 * Запуск: node prisma/seed.js  или  npx prisma db seed
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Создаём администратора
  const existing = await prisma.manager.findUnique({ where: { login: 'admin' } });
  if (!existing) {
    const admin = await prisma.manager.create({
      data: {
        login: 'admin',
        password: 'admin123',
        name: 'Администратор',
        role: 'admin',
      },
    });
    console.log(`✅ Admin created: ${admin.login} / admin123`);
  } else {
    console.log('ℹ️  Admin already exists, skipping.');
  }

  // Создаём тестового менеджера
  const existingManager = await prisma.manager.findUnique({ where: { login: 'manager1' } });
  if (!existingManager) {
    const mgr = await prisma.manager.create({
      data: {
        login: 'manager1',
        password: 'manager123',
        name: 'Менеджер Иванов',
        role: 'manager',
      },
    });
    console.log(`✅ Manager created: ${mgr.login} / manager123`);
  } else {
    console.log('ℹ️  Manager already exists, skipping.');
  }

  console.log('✅ Seed complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
