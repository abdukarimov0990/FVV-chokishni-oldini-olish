const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 1. Update server.js
const serverJsPath = path.join(__dirname, '../backend/server.js');
let serverCode = fs.readFileSync(serverJsPath, 'utf8');

if (!serverCode.includes('crypto.createHash')) {
  serverCode = serverCode.replace(/function savePhotoValue\(photo, checkId\) \{/, "function savePhotoValue(db, photo, checkId) {");
  serverCode = serverCode.replace(/const fileName = \$\{checkId\}-/g, "const hash = crypto.createHash('md5').update(decoded.buffer).digest('hex');\n  db.imageHashes = db.imageHashes || [];\n  if (db.imageHashes.includes(hash)) throw new Error('Bu rasm allaqachon bazaga kiritilgan. Iltimos, boshqa rasm yuklang.');\n  db.imageHashes.push(hash);\n  const fileName = ${checkId}-");
  serverCode = serverCode.replace(/function persistPhotos\(body, checkId\) \{([\s\S]*?)savePhotoValue\(photo, checkId\)/m, "function persistPhotos(db, body, checkId) {\n  return getIncomingPhotos(body)\n    .map(photo => savePhotoValue(db, photo, checkId))");
  serverCode = serverCode.replace(/const photos = persistPhotos\(body, checkId\);/g, "let photos;\n    try { photos = persistPhotos(db, body, checkId); } catch(e) { return badRequest(res, e.message); }");
  serverCode = serverCode.replace(/const nextPhotos = persistPhotos\(body, existingCheck\.id\);/g, "let nextPhotos;\n    try { nextPhotos = persistPhotos(db, body, existingCheck.id); } catch(e) { return badRequest(res, e.message); }");

  fs.writeFileSync(serverJsPath, serverCode, 'utf8');
  console.log('server.js updated');
}

// 2. Clear and populate data.json
const images = fs.readdirSync(path.join(__dirname, '../uploads')).filter(f => f.endsWith('.png'));

const db = { goals: [], checks: [], imageHashes: [] };
const districts = ['andijon-shahar', 'asaka', 'baliqchi', 'buloqboshi', 'xonobod'];
const dates = ['2026-04-03', '2026-04-05', '2026-04-07', '2026-04-08'];
let c = 0;

for (const date of dates) {
  for (const d of districts) {
    const worker = 'ishchi1';
    db.goals.push({
      id: crypto.randomUUID(), district: d, districtName: d + ' tumani',
      worker, workerName: worker, mahalla: 'Markaz', street: 'Katta', count: 5,
      createdAt: Date.now(), date, completed: true
    });
    for (let i = 0; i < 2; i++) {
      c++;
      const img = images[c % images.length] || '';
      db.checks.push({
        id: crypto.randomUUID(), district: d, districtName: d + ' tumani', worker, workerName: worker,
        mahalla: 'Markaz', street: 'Katta', house: String(c*10 + i), owner: 'Fuqaro ' + c,
        status: i % 2 === 0 ? 'tekshirildi' : 'kamchilik',
        faultCount: i % 2 === 0 ? 0 : 2, bartarafCount: i % 2 === 0 ? 0 : 1,
        faultNote: i % 2 === 0 ? '' : 'Simlar ochiq',
        photos: img ? ['/uploads/' + img] : [], photo: img ? '/uploads/' + img : null,
        date, time: Date.now()
      });
    }
  }
}

fs.writeFileSync(path.join(__dirname, '../backend/data.json'), JSON.stringify(db, null, 2), 'utf8');
console.log('data.json populated');
