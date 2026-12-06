const fs = require('fs');

// O'zbek ismlari va familyalari
const ismlar = [
  'Abdulaziz', 'Abdulloh', 'Akbar', 'Akmal', 'Ali', 'Aziz', 'Baxtiyor', 'Behruz', 
  'Dilmurod', 'Farrux', 'Fazliddin', 'Javohir', 'Jasur', 'Kamoliddin', 'Kamron',
  'Murod', 'Nodir', 'Olim', 'Ravshan', 'Rustam', 'Sardor', 'Shavkat', 'Sirojiddin',
  'Umid', 'Zafar', 'Zokir', 'Bobur', 'Jahongir', 'Doniyor', 'Eldor', 'Firdavs',
  'Gulom', 'Hamza', 'Ibrohim', 'Jamshid', 'Komil', 'Laziz', 'Maqsud', 'Nodirbek'
];

const familyalar = [
  'Karimov', 'Rahmonov', 'Aliyev', 'Hoshimov', 'Toshmatov', 'Sattorov', 'Nazarov', 
  'Umarov', 'Abdullayev', 'Ismoilov', 'Yusupov', 'Ahmedov', 'Saidov', 'Murodov',
  'Gafurov', 'Qodirov', 'To\'rayev', 'Matkarimov', 'Soliyev', 'Rahimov', 'Azizov',
  'Holmatov', 'Nematov', 'Olimov', 'Zokirov', 'Baratov', 'Choriyev', 'Dadajonov',
  'Eshonqulov', 'Fayzullayev', 'G\'ulomov', 'Hamrayev', 'Ibrohimov', 'Jo\'rayev'
];

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Mavjud datani o'qish
const data = JSON.parse(fs.readFileSync('./backend/data.json', 'utf8'));

// Fuqarolarning ismlarini yangilash
data.checks = data.checks.map(check => {
  const ism = randomChoice(ismlar);
  const familya = randomChoice(familyalar);
  const yoshi = randomInt(25, 70);
  
  return {
    ...check,
    owner: `${ism} ${familya} (${yoshi} yosh)`
  };
});

// Yangi datani saqlash
fs.writeFileSync('./backend/data.json', JSON.stringify(data, null, 2), 'utf8');

console.log(`${data.checks.length} ta fuqaroning ismi yangilandi!`);
console.log('Endi ular to\'liq ism-familya va yoshi bilan ko\'rsatiladi.');
