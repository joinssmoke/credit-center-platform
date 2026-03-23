const prisma = require('./db');
const fs = require('fs');
const path = require('path');

async function main() {
  const dataDir = path.join(__dirname, 'data');

  // Загружаем данные из JSON
  const users = JSON.parse(fs.readFileSync(path.join(dataDir, 'users.json'), 'utf8'));
  const managers = JSON.parse(fs.readFileSync(path.join(dataDir, 'managers.json'), 'utf8'));

  console.log(`Найдено пользователей: ${users.length}`);
  console.log(`Найдено менеджеров/администраторов: ${managers.length}`);

  // Переносим пользователей
  for (const u of users) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {},
      create: {
        id: u.id,
        phone: u.phone,
        name: u.name,
        role: u.role || 'client',
        status: u.status || 'active',
        offer: u.offer || null,
        createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
      },
    });
    console.log(`  ✓ Пользователь: ${u.name} (${u.phone})`);
  }

  // Переносим менеджеров/администраторов
  for (const m of managers) {
    // Генерируем UUID если id не похож на UUID
    const managerId = m.id.includes('-') ? m.id : undefined;
    await prisma.manager.upsert({
      where: { login: m.login },
      update: { password: m.password, name: m.name, role: m.role || 'manager' },
      create: {
        ...(managerId ? { id: managerId } : {}),
        login: m.login,
        password: m.password,
        name: m.name,
        role: m.role || 'manager',
      },
    });
    console.log(`  ✓ Менеджер: ${m.name} (${m.login})`);
  }

  console.log('\n✅ Seed завершён успешно!');
}

main()
  .catch((e) => {
    console.error('❌ Ошибка seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
