const https = require('https');
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'data.json');
const ENV_FILE = path.join(__dirname, '.env');
let polling = false;
let offset = 0;

function loadToken() {
  let token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (token || !fs.existsSync(ENV_FILE)) return token;
  const line = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)
    .find(item => /^\s*TELEGRAM_BOT_TOKEN\s*=/.test(item));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, '') : '';
}

function readDb() {
  const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (!db.telegramContacts || typeof db.telegramContacts !== 'object') db.telegramContacts = {};
  return db;
}

function writeDb(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function phoneKey(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('998')) digits = digits.slice(3);
  if (digits.length > 9) digits = digits.slice(-9);
  return digits.length === 9 ? digits : '';
}

function request(method, payload = {}) {
  const token = loadToken();
  if (!token) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname: 'api.telegram.org',
      path: `/bot${token}/${method}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      timeout: 30000
    }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          const data = JSON.parse(raw || '{}');
          if (!data.ok) reject(new Error(data.description || `Telegram ${method} xatosi`));
          else resolve(data.result);
        } catch (error) { reject(error); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Telegram server javob bermadi')));
    req.on('error', reject);
    req.end(body);
  });
}

async function handleUpdate(update) {
  const message = update?.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  const contact = message.contact;
  if (contact?.phone_number) {
    const key = phoneKey(contact.phone_number);
    if (key) {
      const db = readDb();
      db.telegramContacts[key] = { chatId, linkedAt: Date.now() };
      writeDb(db);
      await request('sendMessage', {
        chat_id: chatId,
        text: 'Rahmat! Raqamingiz tizimga bog‘landi. Endi farzandingiz bo‘yicha xabarlarni olasiz.',
        reply_markup: { remove_keyboard: true }
      });
    }
    return;
  }
  const text = String(message.text || '').trim();
  if (text === '/start' || text.startsWith('/start ')) {
    const key = phoneKey(text.slice(6).trim());
    if (key) {
      const db = readDb();
      db.telegramContacts[key] = { chatId, linkedAt: Date.now() };
      writeDb(db);
      await request('sendMessage', { chat_id: chatId, text: 'Raqamingiz tizimga bog‘landi.' });
    } else {
      await request('sendMessage', {
        chat_id: chatId,
        text: 'Xabar olish uchun pastdagi tugma orqali telefon raqamingizni yuboring.',
        reply_markup: {
          keyboard: [[{ text: 'Telefon raqamimni yuborish', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
    }
  }
}

async function poll() {
  if (!polling) return;
  try {
    const updates = await request('getUpdates', { offset, timeout: 20, allowed_updates: ['message'] });
    for (const update of updates || []) {
      offset = Math.max(offset, update.update_id + 1);
      await handleUpdate(update);
    }
  } catch (error) {
    console.warn(`Telegram bot: ${error.message}`);
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  setImmediate(poll);
}

function startTelegramBot() {
  if (!loadToken() || polling) return;
  polling = true;
  request('deleteWebhook', { drop_pending_updates: false })
    .then(() => request('getMe'))
    .then(bot => { console.log(`Telegram bot ulandi: @${bot.username}`); poll(); })
    .catch(error => { console.warn(`Telegram bot ulanmagan: ${error.message}`); polling = false; });
}

function stopTelegramBot() {
  polling = false;
}

function notifyParentAboutStudent(student, school) {
  const key = phoneKey(student.parentPhone);
  if (!key || !loadToken()) return;
  const contact = readDb().telegramContacts[key];
  if (!contact?.chatId) return;
  const placeType = [student.caughtLocation, student.caughtPlaceName].filter(Boolean).join(' — ');
  const address = [student.mahalla, student.street].filter(Boolean).join(', ');
  const location = placeType ? `\nJoy: ${placeType}` : '';
  const addressLine = address ? `\nManzil: ${address}` : '';
  const text = `Assalomu alaykum!\n\n${student.firstName} ${student.lastName} bo‘yicha FVV monitoring tizimida qayd kiritildi.\nMaktab: ${school?.displayName || 'maktab'}\nYosh: ${student.age}${location}${addressLine}`;
  request('sendMessage', { chat_id: contact.chatId, text })
    .catch(error => console.warn(`Telegram xabari yuborilmadi: ${error.message}`));
}

module.exports = { startTelegramBot, stopTelegramBot, notifyParentAboutStudent };
