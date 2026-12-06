const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const db = { goals: [], checks: [], imageHashes: [] };
const images = fs.readdirSync(path.join(__dirname, '../uploads')).filter(f => f.endsWith('.png') || f.endsWith('.jpg'));

const districts = [
  { id: 'andijon-shahar', name: 'Andijon shahar' },
  { id: 'andijon-tuman', name: 'Andijon tuman' },
  { id: 'asaka', name: 'Asaka' },
  { id: 'baliqchi', name: 'Baliqchi' },
  { id: 'boz', name: 'Boz' },
  { id: 'buloqboshi', name: 'Buloqboshi' },
  { id: 'izboskan', name: 'Izboskan' },
  { id: 'jalakuduk', name: 'Jalaquduq' },
  { id: 'xojabod', name: 'Xojaobod' },
  { id: 'marhamat', name: 'Marhamat' },
  { id: 'oltinkol', name: 'Oltinko‘l' },
  { id: 'paxtaobod', name: 'Paxtaobod' },
  { id: 'qorgontepa', name: 'Qorgontepa' },
  { id: 'shahrixon', name: 'Shahrixon' },
  { id: 'ulugnor', name: 'Ulugnor' },
  { id: 'xonobod', name: 'Xonobod' }
];

const mahallas = ['Navoiy', 'Bobur', 'Mustaqillik', 'Yoshlik', 'Bahor', 'Istiqlol', 'Guliston', 'Oqtepa'];
const streets = ['Katta kocha', 'Tor kocha', 'Bog kocha', 'Umid', 'Iqbol', 'Zarafshon', 'Tinchlik'];

function randomDate() {
  const days = [3, 5, 7, 8, 10, 12, 14, 15, 18, 20, 22, 25, 27, 28, 29];
  const day = days[Math.floor(Math.random() * days.length)];
  return \2026-04-\\;
}

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

for (let i = 0; i < 200; i++) {
  const d = districts[randInt(0, districts.length - 1)];
  const workerNum = randInt(1, 8);
  const worker = 'ishchi' + workerNum;
  const workerName = \\ - Inspektor \\;
  const date = randomDate();
  
  const m = mahallas[randInt(0, mahallas.length - 1)];
  const s = streets[randInt(0, streets.length - 1)];
  
  const status = Math.random() > 0.3 ? 'tekshirildi' : 'kamchilik';
  let faultCount = 0;
  let bartarafCount = 0;
  let faultNote = '';
  if (status === 'kamchilik') {
    faultCount = randInt(1, 4);
    bartarafCount = randInt(0, faultCount);
    faultNote = 'Xavfsizlik qoidasi buzilgan';
  }

  const img = images[randInt(0, images.length - 1)];

  db.checks.push({
    id: crypto.randomUUID(),
    district: d.id,
    districtName: d.name,
    worker: worker,
    workerName: workerName,
    mahalla: m,
    street: s,
    house: String(randInt(1, 200)),
    owner: 'Fuqaro ' + randInt(100, 999),
    status: status,
    faultCount: faultCount,
    bartarafCount: bartarafCount,
    faultNote: faultNote,
    photos: img ? ['/uploads/' + img] : [],
    photo: img ? '/uploads/' + img : null,
    date: date,
    time: Date.now() - randInt(0, 86400000)
  });
}

// Add some goals
for (const d of districts) {
  for (let w = 1; w <= 3; w++) {
    const worker = 'ishchi' + w;
    db.goals.push({
      id: crypto.randomUUID(),
      district: d.id,
      districtName: d.name,
      worker: worker,
      workerName: \\ - Inspektor \\,
      mahalla: mahallas[randInt(0, mahallas.length - 1)],
      street: streets[randInt(0, streets.length - 1)],
      count: randInt(10, 40),
      createdAt: Date.now(),
      date: randomDate(),
      completed: Math.random() > 0.5
    });
  }
}

fs.writeFileSync(path.join(__dirname, '../backend/data.json'), JSON.stringify(db, null, 2), 'utf8');
console.log('Inserted 200 checks and goals');
