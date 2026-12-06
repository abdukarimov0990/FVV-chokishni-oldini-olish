// Eskiz.uz SMS shlyuzi integratsiyasi.
// Kirish maʼlumotlari .env dan olinadi:
//   ESKIZ_EMAIL, ESKIZ_PASSWORD, ESKIZ_FROM (sender, default "4546")
// Token .eskiz-token fayliga keshlanadi (~30 kun amal qiladi), 401 da qayta login.
const https = require('https');
const fs = require('fs');
const path = require('path');

const ENV_FILE = path.join(__dirname, '.env');
const TOKEN_FILE = path.join(__dirname, '.eskiz-token');
const HOST = 'notify.eskiz.uz';

let cachedToken = null;

function readEnvVar(name) {
  let v = String(process.env[name] || '').trim();
  if (v || !fs.existsSync(ENV_FILE)) return v;
  const line = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)
    .find(l => new RegExp('^\\s*' + name + '\\s*=').test(l));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, '') : '';
}

function config() {
  return {
    email: readEnvVar('ESKIZ_EMAIL'),
    password: readEnvVar('ESKIZ_PASSWORD'),
    from: readEnvVar('ESKIZ_FROM') || '4546'
  };
}

function isSmsEnabled() {
  const c = config();
  return !!(c.email && c.password);
}

// Har qanday koʻrinishdagi raqamni 998XXXXXXXXX (12 raqam) ga keltiradi
function normalizePhone(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (d.length === 9) d = '998' + d;
  if (d.length > 12 && d.startsWith('998')) d = d.slice(0, 12);
  if (d.length > 12) d = d.slice(-12);
  return (d.length === 12 && d.startsWith('998')) ? d : '';
}

function request(method, apiPath, { token, form } = {}) {
  return new Promise((resolve, reject) => {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    let body = '';
    if (form) {
      body = Object.entries(form)
        .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
        .join('&');
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = Buffer.byteLength(body);
    }
    const req = https.request({ hostname: HOST, path: '/api' + apiPath, method, headers, timeout: 20000 }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', c => { raw += c; });
      res.on('end', () => {
        let data;
        try { data = JSON.parse(raw || '{}'); } catch { data = { raw }; }
        resolve({ status: res.statusCode, data });
      });
    });
    req.on('timeout', () => req.destroy(new Error('Eskiz javob bermadi (timeout)')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function login() {
  const c = config();
  if (!c.email || !c.password) throw new Error('ESKIZ_EMAIL / ESKIZ_PASSWORD yoʻq');
  const { status, data } = await request('POST', '/auth/login', { form: { email: c.email, password: c.password } });
  const token = data && data.data && data.data.token;
  if (!token) throw new Error('Eskiz login xatosi: ' + (data && data.message ? JSON.stringify(data.message) : status));
  cachedToken = token;
  try { fs.writeFileSync(TOKEN_FILE, token, 'utf8'); } catch {}
  return token;
}

function loadToken() {
  if (cachedToken) return cachedToken;
  try { if (fs.existsSync(TOKEN_FILE)) cachedToken = (fs.readFileSync(TOKEN_FILE, 'utf8').trim() || null); } catch {}
  return cachedToken;
}

async function ensureToken() {
  return loadToken() || await login();
}

// Asosiy funksiya — bitta SMS yuboradi. Xatolikda throw QILMAYDI (loglaydi).
async function sendSms(phone, message) {
  if (!isSmsEnabled()) return { ok: false, skipped: 'sms-disabled' };
  const mobile = normalizePhone(phone);
  if (!mobile) return { ok: false, error: 'invalid-phone' };
  const from = config().from;
  try {
    let token = await ensureToken();
    let res = await request('POST', '/message/sms/send', { token, form: { mobile_phone: mobile, message, from } });
    if (res.status === 401) { // token eskirgan — qayta login va bitta qayta urinish
      token = await login();
      res = await request('POST', '/message/sms/send', { token, form: { mobile_phone: mobile, message, from } });
    }
    const ok = res.status >= 200 && res.status < 300 &&
      (res.data && (res.data.id || res.data.status === 'waiting' || /waiting/i.test(res.data.message || '')));
    if (!ok) console.warn('SMS yuborilmadi:', res.status, JSON.stringify(res.data).slice(0, 200));
    return { ok, status: res.status, data: res.data };
  } catch (e) {
    console.warn('SMS xatosi:', e.message);
    return { ok: false, error: e.message };
  }
}

// "Ushlangan" xabari matni (ASCII — bitta SMS ichida sigʻishi uchun).
// DIQQAT: bu matn Eskiz kabinetida shablon sifatida tasdiqlanishi shart.
function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = String(d).split('-');
  return (y && m && day) ? `${day}.${m}.${y}` : String(d);
}

function buildCaughtMessage({ name, date, location, place }) {
  const where = [location, place].filter(Boolean).join(', ');
  const at = where ? ` ${where} yaqinida` : '';
  return `Hurmatli ota-ona! Farzandingiz ${name} ${fmtDate(date)} kuni${at} suv havzasi yaqinida aniqlandi. Farzandingiz xavfsizligiga etibor bering. FVV Andijon.`;
}

module.exports = { sendSms, isSmsEnabled, buildCaughtMessage, normalizePhone };
