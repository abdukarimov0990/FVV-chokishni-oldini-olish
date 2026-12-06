// =====================================================================
// FVV Andijon — keng qamrovli SEED generator
// Mart → bugun (2026-06-20) oralig'ida har xil sanali realistik ma'lumot.
// backend/data.json ni TO'LIQ qayta yozadi (avval zaxira oling).
// Ishga tushirish:  node scratch/seed.js
// =====================================================================
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'backend', 'data.json');
const TODAY = '2026-06-20';
const START = '2026-03-15';

// React (constants.js) bilan bir xil nomlar (diakritik bilan)
const DISTRICTS = [
  { id: 'andijon-shahar', name: 'Andijon shahar' },
  { id: 'andijon-tuman', name: 'Andijon tuman' },
  { id: 'asaka', name: 'Asaka' },
  { id: 'baliqchi', name: 'Baliqchi' },
  { id: 'boz', name: 'Bo‘z' },
  { id: 'buloqboshi', name: 'Buloqboshi' },
  { id: 'izboskan', name: 'Izboskan' },
  { id: 'jalakuduk', name: 'Jalaquduq' },
  { id: 'xojabod', name: 'Xo‘jaobod' },
  { id: 'marhamat', name: 'Marhamat' },
  { id: 'oltinkol', name: 'Oltinko‘l' },
  { id: 'paxtaobod', name: 'Paxtaobod' },
  { id: 'qorgontepa', name: 'Qo‘rg‘ontepa' },
  { id: 'shahrixon', name: 'Shahrixon' },
  { id: 'ulugnor', name: 'Ulug‘nor' },
  { id: 'xonobod', name: 'Xonobod shahar' }
];

const MAHALLA = ['Istiqlol', 'Yoshlik', 'Navoiy', 'Bobur', 'Bahor', 'Guliston', 'Mustaqillik', 'Oqtepa', 'Do‘stlik', 'Birlik', 'Chinor', 'Obod', 'Sharq', 'Yangiobod'];
const STREET = ['Mustaqillik ko‘chasi', 'Amir Temur', 'Navoiy', 'Bobur', 'Zarafshon', 'Tinchlik', 'Bog‘ ko‘chasi', 'Furqat', 'Cho‘lpon', 'Sayilgoh', 'Gulzor', 'Yangi hayot'];

const FIRST = ['Akmal', 'Jasur', 'Sardor', 'Bekzod', 'Dilshod', 'Ulug‘bek', 'Sherzod', 'Otabek', 'Aziz', 'Rustam', 'Shavkat', 'Farrux', 'Doniyor', 'Islom', 'Kamol', 'Nodir', 'Sanjar', 'Temur', 'Murod', 'Anvar', 'Gulnora', 'Dilnoza', 'Malika', 'Nigora', 'Zulfiya', 'Sevara', 'Madina', 'Shahnoza'];
const LAST = ['Aliyev', 'Karimov', 'Rahimov', 'Yusupov', 'To‘xtayev', 'Ergashev', 'Qodirov', 'Sobirov', 'Usmonov', 'Ibrohimov', 'Mirzayev', 'Tursunov', 'Nazarov', 'Hakimov', 'Saidov', 'Abdullayev', 'Yo‘ldoshev', 'Mahmudov'];

const NOTES = [
  'Yong‘in o‘chirgich muddati o‘tgan',
  'Elektr simlari ochiq holatda',
  'Evakuatsiya yo‘li to‘silgan',
  'Gaz jihozi noto‘g‘ri o‘rnatilgan',
  'Tutun datchigi ishlamayapti',
  'Xavfsizlik qoidasi buzilgan',
  'Yong‘in chiqish eshigi yopiq',
  'Ombor yonida tez yonuvchi material'
];

const PHOTOS = [
  '/uploads/fire_inspection_1_1777464720245.png',
  '/uploads/fire_inspection_2_1777465156738.png',
  '/uploads/fire_inspection_3_1777465440462.png',
  '/uploads/fire_inspection_4_1777471677159.png',
  '/uploads/fire_inspection_5_1777471692246.png',
  '/uploads/media__1777461133316.png',
  '/uploads/a1574256-cc6b-4bde-bd6d-da5ba56de702-1777445074922-79f344ad-bd9b-4c2f-bb2f-72ef19e3f496.jpg',
  '/uploads/870e27f3-0b06-4998-bde5-9c71891da6bb-1777445057891-85651cd8-b39d-4f5e-bbbd-b4da82b6e6eb.jpg',
  '/uploads/95addb05-f95f-4111-a6b7-fb8ef1102b59-1777520681556-a72020da-4011-45d6-85af-4cc99aba7b87.jpg',
  '/uploads/549204fa-889c-4233-a14b-e7f9e42765f8-1777493380730-2d3e5782-d1ab-4f0f-bcba-c09ae9a1e7a4.jpg'
];

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const chance = p => Math.random() < p;

function dateList(start, end) {
  const out = [];
  const d = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  while (d <= e) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    d.setDate(d.getDate() + 1);
  }
  return out;
}
const isWeekend = (dateStr) => { const w = new Date(dateStr + 'T00:00:00').getDay(); return w === 0 || w === 6; };

function fullName() { return `${pick(FIRST)} ${pick(LAST)}`; }

function makePhotos() {
  if (chance(0.42)) return [];                 // rasmsiz
  const n = chance(0.7) ? 1 : ri(2, 3);        // ko'pincha 1 ta, ba'zan 2-3
  const set = new Set();
  while (set.size < n) set.add(pick(PHOTOS));
  return [...set];
}

function makeCheck(district, dateStr, houseSeq) {
  const wn = ri(1, 8);
  const worker = `ishchi${wn}`;
  const workerName = `${district.name} - Inspektor ${wn}`;
  const isKam = chance(0.36);

  let faultCount = 0, bartarafCount = 0, faultNote = '';
  if (isKam) {
    faultCount = ri(1, 6);
    const r = Math.random();
    if (r < 0.40) bartarafCount = faultCount;                 // to'liq bartaraf
    else if (r < 0.75) bartarafCount = ri(1, Math.max(1, faultCount - 1)); // qisman
    else bartarafCount = 0;                                   // ochiq
    faultNote = pick(NOTES);
  }

  const photos = makePhotos();
  // vaqt — shu kun ichida ish soatlari
  const base = new Date(dateStr + 'T00:00:00').getTime();
  const time = base + ri(8, 18) * 3600 * 1000 + ri(0, 59) * 60000;

  return {
    id: uuid(),
    district: district.id,
    districtName: district.name,
    worker,
    workerName,
    mahalla: pick(MAHALLA),
    street: pick(STREET),
    house: String(houseSeq) + (chance(0.2) ? pick(['A', 'B', '/1', '/2']) : ''),
    owner: `${fullName()} (${ri(24, 70)} yosh)`,
    status: isKam ? 'kamchilik' : 'tekshirildi',
    faultCount,
    bartarafCount,
    faultNote,
    photos,
    photo: photos[0] || null,
    date: dateStr,
    time
  };
}

function build() {
  const dates = dateList(START, TODAY);
  const checks = [];
  const goals = [];

  for (const district of DISTRICTS) {
    // tuman "faolligi" — har tuman har xil hajmda
    const activity = 0.55 + Math.random() * 0.5; // 0.55..1.05 koeffitsient
    let houseSeq = ri(1, 40);

    for (const dateStr of dates) {
      let n;
      const r = Math.random();
      if (r < 0.34) n = 0;
      else if (r < 0.68) n = ri(1, 2);
      else if (r < 0.90) n = ri(2, 4);
      else n = ri(4, 7);
      n = Math.round(n * activity);
      if (isWeekend(dateStr)) n = Math.round(n * 0.4);
      // oxirgi 5 kun har doim biroz faol bo'lsin
      const daysFromEnd = (new Date(TODAY) - new Date(dateStr)) / 86400000;
      if (daysFromEnd <= 5 && n === 0 && chance(0.7)) n = ri(1, 3);

      for (let i = 0; i < n; i++) {
        houseSeq += ri(1, 6);
        checks.push(makeCheck(district, dateStr, houseSeq));
      }
    }

    // ===== Maqsadlar (goals) =====
    // Har bir inspektor uchun bittadan FAOL maqsad (recent) + ba'zi tugagan tarixiy
    for (let wn = 1; wn <= 8; wn++) {
      const worker = `ishchi${wn}`;
      const workerName = `${district.name} - Inspektor ${wn}`;
      // tugagan tarixiy maqsadlar
      const histCount = ri(0, 2);
      for (let h = 0; h < histCount; h++) {
        const gd = pick(dates.slice(0, Math.max(1, dates.length - 14)));
        goals.push({
          id: uuid(), district: district.id, districtName: district.name,
          worker, workerName,
          mahalla: pick(MAHALLA), street: pick(STREET),
          count: ri(20, 50), createdAt: new Date(gd + 'T08:00:00').getTime(),
          date: gd, completed: true
        });
      }
      // faol maqsad (60% inspektorlarda)
      if (chance(0.6)) {
        const gd = pick(dates.slice(-7));
        goals.push({
          id: uuid(), district: district.id, districtName: district.name,
          worker, workerName,
          mahalla: pick(MAHALLA), street: pick(STREET),
          count: ri(20, 50), createdAt: new Date(gd + 'T08:00:00').getTime(),
          date: gd, completed: false
        });
      }
    }
  }

  checks.sort((a, b) => (a.time || 0) - (b.time || 0));
  return { goals, checks };
}

const db = build();
fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');

const dates = [...new Set(db.checks.map(c => c.date))].sort();
console.log(`✓ Seed yozildi: ${DATA_FILE}`);
console.log(`  checks: ${db.checks.length}`);
console.log(`  goals:  ${db.goals.length}  (faol: ${db.goals.filter(g => !g.completed).length})`);
console.log(`  sanalar: ${dates[0]} → ${dates[dates.length - 1]}  (${dates.length} ta kun)`);
console.log(`  tumanlar: ${new Set(db.checks.map(c => c.district)).size}`);
console.log(`  kamchilik: ${db.checks.filter(c => c.status === 'kamchilik').length}, tekshirildi: ${db.checks.filter(c => c.status === 'tekshirildi').length}`);
console.log(`  rasmli qaydlar: ${db.checks.filter(c => (c.photos || []).length).length}`);
