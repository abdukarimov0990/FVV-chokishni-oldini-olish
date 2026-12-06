// ===== STORAGE =====
export function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
export function load(key, def = null) {
  try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : def; }
  catch { return def; }
}
export function removeStored(key) { localStorage.removeItem(key); }

// ===== DATE HELPERS =====
export function todayStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
export function fmtDate(d) { if (!d) return '—'; const [y, m, day] = d.split('-'); return `${day}.${m}.${y}`; }
export function fmtTime(ts) { return new Date(ts).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }); }

// ===== BOLA MA'LUMOTLARI (eski va yangi formatlar) =====
export function getChildFullName(c) {
  const last = (c.lastName || '').trim();
  const first = (c.firstName || '').trim();
  if (last || first) return `${last} ${first}`.trim();
  return (c.owner || '—').trim() || '—';
}

export function getSchoolClass(c) {
  return c.schoolClass || c.class || c.sinf || '—';
}

export function getCheckPhotos(c) {
  return Array.isArray(c.photos) && c.photos.length ? c.photos : (c.photo ? [c.photo] : []);
}

export function calcStats(checks) {
  const ages = checks.map(c => Number(c.age)).filter(a => a > 0);
  return {
    total: checks.length,
    mahallas: new Set(checks.map(c => c.mahalla).filter(Boolean)).size,
    schools: new Set(checks.map(c => c.school).filter(Boolean)).size,
    workers: new Set(checks.map(c => c.worker)).size,
    avgAge: ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : 0
  };
}

// ===== TELEFON =====
const PHONE_PREFIX = '+998';
export function normalizePhone(val) {
  let raw = String(val || '').trim();
  if (!raw) return '';
  // Remove all non-digit chars except leading +
  raw = raw.replace(/[^\d+]/g, '');
  // Strip various +998 prefix variants
  const stripped = raw.replace(/^\+?998/, '');
  return PHONE_PREFIX + stripped;
}
export function phoneDisplay(val) {
  const num = normalizePhone(val);
  if (!num) return '';
  // Format: +998 XX XXX XX XX
  const digits = num.slice(4); // after +998
  if (digits.length <= 2) return `+998 ${digits}`;
  if (digits.length <= 5) return `+998 ${digits.slice(0,2)} ${digits.slice(2)}`;
  if (digits.length <= 7) return `+998 ${digits.slice(0,2)} ${digits.slice(2,5)} ${digits.slice(5)}`;
  if (digits.length <= 9) return `+998 ${digits.slice(0,2)} ${digits.slice(2,5)} ${digits.slice(5,7)} ${digits.slice(7)}`;
  return `+998 ${digits.slice(0,2)} ${digits.slice(2,5)} ${digits.slice(5,7)} ${digits.slice(7,9)}`;
}

// Trend ma'lumotlari (oxirgi N kun)
export function getTrendData(days, endDateStr, checksForDate) {
  const result = [];
  const endDate = new Date(`${endDateStr}T00:00:00`);
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate);
    date.setDate(date.getDate() - i);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    result.push({
      label: fmtDate(dateStr).slice(0, 5),
      checked: checksForDate(dateStr).length
    });
  }
  return result;
}

// Rasmni siqib base64 ga aylantirish
export function fileToCompressedBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Fayl rasm emas'));
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        try {
          const MAX = 1200;
          let w = img.width || 800;
          let h = img.height || 600;
          if (w > MAX || h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else { w = Math.round(w * MAX / h); h = MAX; }
          }
          if (w < 1) w = 1;
          if (h < 1) h = 1;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.80);
          resolve(dataUrl);
        } catch (ex) {
          reject(ex);
        }
      };
      img.onerror = function () { reject(new Error("Rasmni o'qishda xatolik")); };
      img.src = ev.target.result;
    };
    reader.onerror = function () { reject(new Error("Faylni o'qishda xatolik")); };
    reader.readAsDataURL(file);
  });
}
