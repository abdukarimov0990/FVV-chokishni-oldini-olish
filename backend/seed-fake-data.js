/**
 * Fake maktab va o'quvchi ma'lumotlarini data.json ga qo'shadi.
 * Ishlatish: node backend/seed-fake-data.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = path.join(__dirname, 'data.json');

const DISTRICTS = [
  { id: 'andijon-shahar', name: 'Andijon shahar' },
  { id: 'andijon-tuman', name: 'Andijon tuman' },
  { id: 'asaka', name: 'Asaka' },
  { id: 'marhamat', name: 'Marhamat' },
  { id: 'baliqchi', name: 'Baliqchi' },
  { id: 'shahrixon', name: 'Shahrixon' },
  { id: 'xonobod', name: 'Xonobod' },
  { id: 'paxtaobod', name: 'Paxtaobod' },
  { id: 'qorgontepa', name: 'Qorgontepa' },
  { id: 'xojabod', name: 'Xojaobod' }
];

const FIRST_NAMES = [
  'Jasur', 'Dilshod', 'Sardor', 'Otabek', 'Bobur', 'Shohruh', 'Mirzo', 'Aziz',
  'Kamola', 'Nilufar', 'Feruza', 'Aziza', 'Madina', 'Sevinch', 'Dilnoza', 'Gulnoza',
  'Rustam', 'Javohir', 'Sherzod', 'Ulugbek', 'Nodir', 'Bekzod', 'Sanjar', 'Timur',
  'Zarina', 'Maftuna', 'Laylo', 'Shahlo', 'Nigora', 'Mohira', 'Charos', 'Dilorom'
];

const LAST_NAMES = [
  'Karimov', 'Toshmatov', 'Rahimov', 'Yusupov', 'Qodirov', 'Nazarov', 'Ergashev',
  'Saidov', 'Mirzayev', 'Xolmatov', 'Abdullayev', 'Ismoilov', 'Rustamov', 'Umarov',
  'Tursunov', 'Hamidov', 'Salimov', 'Normatov', 'Jo\'rayev', 'Mamatov', 'Boltayev'
];

const PARENT_NAMES = [
  'Karimov Rustam', 'Toshmatova Mohira', 'Rahimov Bahodir', 'Yusupova Dilbar',
  'Qodirov Anvar', 'Nazarova Sevara', 'Ergashev Olim', 'Saidova Nafisa',
  'Mirzayev Jahongir', 'Xolmatov Sherzod', 'Abdullayeva Maftuna', 'Ismoilov Sardor'
];

const DATES = [
  '2026-05-28', '2026-05-30', '2026-06-02', '2026-06-05', '2026-06-08',
  '2026-06-12', '2026-06-15', '2026-06-18', '2026-06-20', '2026-06-22',
  '2026-06-25', '2026-06-28', '2026-06-30'
];

const SCHOOL_PLAN = [
  { district: 'andijon-shahar', type: 'davlat', num: '12' },
  { district: 'andijon-shahar', type: 'davlat', num: '34' },
  { district: 'andijon-shahar', type: 'davlat', num: '45' },
  { district: 'andijon-shahar', type: 'xususiy', name: 'Farovonlik maktabi' },
  { district: 'andijon-tuman', type: 'davlat', num: '5' },
  { district: 'andijon-tuman', type: 'davlat', num: '18' },
  { district: 'asaka', type: 'davlat', num: '7' },
  { district: 'asaka', type: 'davlat', num: '22' },
  { district: 'marhamat', type: 'davlat', num: '32' },
  { district: 'marhamat', type: 'davlat', num: '9' },
  { district: 'baliqchi', type: 'davlat', num: '3' },
  { district: 'baliqchi', type: 'davlat', num: '14' },
  { district: 'shahrixon', type: 'davlat', num: '11' },
  { district: 'shahrixon', type: 'xususiy', name: 'Istiqlol maktabi' },
  { district: 'xonobod', type: 'davlat', num: '6' },
  { district: 'xonobod', type: 'davlat', num: '21' },
  { district: 'paxtaobod', type: 'davlat', num: '8' },
  { district: 'qorgontepa', type: 'davlat', num: '15' },
  { district: 'qorgontepa', type: 'davlat', num: '27' },
  { district: 'xojabod', type: 'davlat', num: '4' }
];

const INSPECTORS = {
  'andijon-shahar': { id: 'ishchi1', name: 'Andijon shahar - Ishchi 1' },
  'andijon-tuman': { id: 'ishchi2', name: 'Andijon tuman - Ishchi 2' },
  'asaka': { id: 'ishchi1', name: 'Asaka - Ishchi 1' },
  'marhamat': { id: 'ishchi1', name: 'Marhamat - Ishchi 1' },
  'baliqchi': { id: 'ishchi3', name: 'Baliqchi - Ishchi 3' },
  'shahrixon': { id: 'ishchi1', name: 'Shahrixon - Ishchi 1' },
  'xonobod': { id: 'ishchi2', name: 'Xonobod - Ishchi 2' },
  'paxtaobod': { id: 'ishchi1', name: 'Paxtaobod - Ishchi 1' },
  'qorgontepa': { id: 'ishchi4', name: 'Qorgontepa - Ishchi 4' },
  'xojabod': { id: 'ishchi1', name: 'Xojaobod - Ishchi 1' }
};

function uuid() { return crypto.randomUUID(); }

function dateToTime(dateStr, hour = 10) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, hour, Math.floor(Math.random() * 59)).getTime();
}

function pick(arr, i) { return arr[i % arr.length]; }

function phone(i) {
  const codes = ['90', '91', '93', '94', '95', '97', '98', '99'];
  const c = codes[i % codes.length];
  const n = String(1000000 + (i * 13789) % 9000000).slice(0, 7);
  return `${c} ${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5)}`;
}

function buildStructure(schoolIndex, districtId) {
  const divisions = [];
  const classes = [];
  const students = [];
  const divisionCount = 4 + (schoolIndex % 5); // 4-8 sinflar

  for (let g = 1; g <= divisionCount; g++) {
    const divId = uuid();
    divisions.push({ id: divId, name: `${g}-sinf`, order: g });

    const letters = g <= 4 ? ['A', 'B', 'V'] : ['A', 'B', 'D'];
    letters.forEach((letter, li) => {
      const classId = uuid();
      classes.push({ id: classId, divisionId: divId, name: `${g}-${letter}` });

      for (let sub = 1; sub <= 3; sub++) {
        const count = 2 + ((schoolIndex + g + li + sub) % 3);
        for (let s = 0; s < count; s++) {
          const idx = schoolIndex * 40 + g * 10 + li * 3 + sub * 2 + s;
          const dateIdx = idx % DATES.length;
          const createdAt = dateToTime(DATES[dateIdx], 9 + (s % 6));
          const hasInspector = (idx % 4 === 0);
          const updatedAt = hasInspector
            ? dateToTime(DATES[(dateIdx + 2) % DATES.length], 14)
            : createdAt;

          students.push({
            id: uuid(),
            classId,
            divisionId: divId,
            subsection: sub,
            firstName: pick(FIRST_NAMES, idx),
            lastName: pick(LAST_NAMES, idx + 3),
            age: g + 6 + (s % 2),
            parentName: pick(PARENT_NAMES, idx),
            parentPhone: phone(idx),
            photos: [],
            createdAt,
            updatedAt,
            ...(hasInspector ? {
              inspectorUpdatedAt: updatedAt,
              inspectorId: INSPECTORS[districtId]?.id || 'ishchi1',
              inspectorName: INSPECTORS[districtId]?.name || 'Inspektor'
            } : {})
          });
        }
      }
    });
  }

  return { divisions, classes, students };
}

function schoolKey(type, num, name) {
  return type === 'davlat' ? String(num) : String(name).trim().toLowerCase();
}

function displayName(type, num, name) {
  return type === 'davlat' ? `${num}-maktab` : name;
}

function main() {
  const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (!Array.isArray(db.schools)) db.schools = [];
  if (!db.schoolStructures) db.schoolStructures = {};

  let added = 0;
  let enriched = 0;

  SCHOOL_PLAN.forEach((plan, i) => {
    const district = DISTRICTS.find(d => d.id === plan.district);
    const key = schoolKey(plan.type, plan.num, plan.name);
    const existing = db.schools.find(s =>
      s.district === plan.district && s.type === plan.type && s.schoolKey === key
    );

    let schoolId;
    if (existing) {
      schoolId = existing.id;
      const current = db.schoolStructures[schoolId];
      if (!current || !current.students?.length) {
        db.schoolStructures[schoolId] = buildStructure(i, plan.district);
        enriched++;
        console.log(`  + To'ldirildi: ${existing.displayName} (${district.name})`);
      } else {
        console.log(`  ~ O'tkazildi: ${existing.displayName} (ma'lumot bor)`);
      }
      return;
    }

    schoolId = uuid();
    const loginBase = plan.type === 'davlat' ? `m${plan.num}` : `x${i}`;
    const school = {
      id: schoolId,
      district: plan.district,
      districtName: district.name,
      type: plan.type,
      schoolKey: key,
      schoolNumber: plan.type === 'davlat' ? plan.num : null,
      schoolName: plan.type === 'xususiy' ? plan.name : null,
      displayName: displayName(plan.type, plan.num, plan.name),
      username: loginBase,
      password: 'maktab123',
      createdAt: dateToTime(DATES[i % DATES.length])
    };

    db.schools.push(school);
    db.schoolStructures[schoolId] = buildStructure(i, plan.district);
    added++;
    console.log(`  + Qo'shildi: ${school.displayName} (${district.name}) — login: ${school.username} / maktab123`);
  });

  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');

  const totalStudents = Object.values(db.schoolStructures)
    .reduce((sum, st) => sum + (st.students?.length || 0), 0);

  console.log('\nTayyor!');
  console.log(`  Yangi maktablar: ${added}`);
  console.log(`  To'ldirilgan: ${enriched}`);
  console.log(`  Jami maktablar: ${db.schools.length}`);
  console.log(`  Jami o'quvchilar: ${totalStudents}`);
}

main();
