const db = require('./db.js');

async function test() {
  const managers = await db.manager.findMany();
  console.log('✅ Managers in DB:', managers.map(m => m.login));

  const users = await db.user.findMany();
  console.log('✅ Users in DB:', users.length);

  await db.$disconnect();
  console.log('✅ DB connection closed OK');
}

test().catch(e => {
  console.error('❌ ERROR:', e.message);
  process.exit(1);
});
