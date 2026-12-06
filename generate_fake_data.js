const fs = require('fs');

// Tumanlar ro'yxati
const DISTRICTS = [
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
  { id: 'oltinkol', name: 'Oltinkol' },
  { id: 'paxtaobod', name: 'Paxtaobod' },
  { id: 'qorgontepa', name: 'Qorgontepa' },
  { id: 'shahrixon', name: 'Shahrixon' },
  { id: 'ulugnor', name: 'Ulugnor' },
  { id: 'xonobod', name: 'Xonobod' }
];

// Mahallalar va ko'chalar
const mahallalar = ['Istiqlol', 'Yoshlik', 'Navoiy', 'Bobur', 'Bahor', 'Guliston', 'Mustaqillik', 'Oqtepa'];
const kuchalar = ['Tor kocha', 'Katta kocha', 'Iqbol', 'Umid', 'Tinchlik', 'Bog kocha', 'Zarafshon'];

// Rasmlar ro'yxati
const photos = [
  '/uploads/fire_inspection_1_1777464720245.png',
  '/uploads/fire_inspection_2_1777465156738.png',
  '/uploads/fire_inspection_3_1777465440462.png',
  '/uploads/fire_inspection_4_1777471677159.png',
  '/uploads/fire_inspection_5_1777471692246.png',
  '/uploads/media__1777461133316.png',
  '/uploads/a1574256-cc6b-4bde-bd6d-da5ba56de702-1777445074922-79f344ad-bd9b-4c2f-bb2f-72ef19e3f496.jpg',
  '/uploads/870e27f3-0b06-4998-bde5-9c71891da6bb-1777445057891-85651cd8-b39d-4f5e-bbbd-b4da82b6e6eb.jpg'
];

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateChecks() {
  const checks = [];
  const startDate = new Date('2026-04-01');
  const endDate = new Date('2026-04-30');
  
  DISTRICTS.forEach(district => {
    // Har bir tuman uchun 15-25 ta tekshiruv
    const checkCount = randomInt(15, 25);
    
    for (let i = 0; i < checkCount; i++) {
      // Random sanani tanlash
      const randomDate = new Date(startDate.getTime() + Math.random() * (endDate.getTime() - startDate.getTime()));
      const dateStr = randomDate.toISOString().split('T')[0];
      
      // Random inspektor (1-8)
      const workerNum = randomInt(1, 8);
      const worker = `ishchi${workerNum}`;
      const workerName = `${district.name} - Inspektor ${workerNum}`;
      
      // Random mahalla va ko'cha
      const mahalla = randomChoice(mahallalar);
      const street = randomChoice(kuchalar);
      
      // Random uy raqami va egasi
      const house = randomInt(1, 200);
      const owner = `Fuqaro ${randomInt(100, 999)}`;
      
      // Random status
      const status = Math.random() > 0.3 ? 'tekshirildi' : 'kamchilik';
      
      let faultCount = 0;
      let bartarafCount = 0;
      let faultNote = '';
      
      if (status === 'kamchilik') {
        faultCount = randomInt(1, 5);
        bartarafCount = Math.random() > 0.5 ? randomInt(0, faultCount) : 0;
        faultNote = 'Xavfsizlik qoidasi buzilgan';
      }
      
      // Random vaqt
      const time = Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000);
      
      // Random rasm
      const photo = randomChoice(photos);
      
      checks.push({
        id: uuid(),
        district: district.id,
        districtName: district.name,
        worker,
        workerName,
        mahalla,
        street,
        house: house.toString(),
        owner,
        status,
        faultCount,
        bartarafCount,
        faultNote,
        photos: [photo],
        photo,
        date: dateStr,
        time
      });
    }
  });
  
  return checks;
}

// Mavjud datani o'qish
const existingData = JSON.parse(fs.readFileSync('./backend/data.json', 'utf8'));

// Yangi tekshiruvlarni yaratish
const newChecks = generateChecks();

// Mavjud tekshiruvlarga yangilarini qo'shish
existingData.checks = [...existingData.checks, ...newChecks];

// Yangi datani saqlash
fs.writeFileSync('./backend/data.json', JSON.stringify(existingData, null, 2), 'utf8');

console.log(`${newChecks.length} ta yangi tekshiruv qo'shildi!`);
console.log(`Jami tekshiruvlar soni: ${existingData.checks.length}`);
