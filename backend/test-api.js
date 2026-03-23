const prisma = require('./db');

async function main() {
  const managers = await prisma.manager.findMany();
  console.log('MANAGERS COUNT:', managers.length);
  for (const m of managers) {
    console.log('  -', m.login, '/', m.password, '/', m.role, '/', m.name);
  }

  const users = await prisma.user.findMany();
  console.log('USERS COUNT:', users.length);

  // Test HTTP
  const http = require('http');
  
  const loginBody = JSON.stringify({ login: 'admin', password: 'admin123' });
  console.log('Sending POST /api/auth/manager with body:', loginBody);

  const result = await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3001,
      path: '/api/auth/manager',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(loginBody)
      }
    }, res => {
      let buf = '';
      res.on('data', c => buf += c);
      res.on('end', () => {
        console.log('STATUS:', res.statusCode);
        console.log('BODY:', buf);
        resolve({ status: res.statusCode, body: buf });
      });
    });
    req.on('error', e => {
      console.log('ERROR:', e.message);
      reject(e);
    });
    req.write(loginBody);
    req.end();
  });

  if (result.status === 200) {
    const parsed = JSON.parse(result.body);
    const token = parsed.token;
    console.log('TOKEN:', token);

    // Stats
    const statsResult = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: 'localhost', port: 3001, path: '/api/admin/stats',
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token }
      }, res => {
        let buf = '';
        res.on('data', c => buf += c);
        res.on('end', () => {
          console.log('STATS STATUS:', res.statusCode);
          console.log('STATS BODY:', buf);
          resolve(buf);
        });
      });
      req.on('error', reject);
      req.end();
    });
  }

  await prisma.$disconnect();
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
