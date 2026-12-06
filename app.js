// =============================================
// FVV ANDIJON – MONITORING TIZIMI v2
// =============================================

const DISTRICTS = [
  { id: 'viloyat', name: 'Andijon viloyati', scope: 'region' },
  { id: 'andijon-shahar', name: 'Andijon shahar', scope: 'district' },
  { id: 'andijon-tuman', name: 'Andijon tuman', scope: 'district' },
  { id: 'asaka', name: 'Asaka', scope: 'district' },
  { id: 'baliqchi', name: 'Baliqchi', scope: 'district' },
  { id: 'boz', name: 'Bo‘z', scope: 'district' },
  { id: 'buloqboshi', name: 'Buloqboshi', scope: 'district' },
  { id: 'izboskan', name: 'Izboskan', scope: 'district' },
  { id: 'jalakuduk', name: 'Jalaquduq', scope: 'district' },
  { id: 'xojabod', name: 'Xo‘jaobod', scope: 'district' },
  { id: 'marhamat', name: 'Marhamat', scope: 'district' },
  { id: 'oltinkol', name: 'Oltinko‘l', scope: 'district' },
  { id: 'paxtaobod', name: 'Paxtaobod', scope: 'district' },
  { id: 'qorgontepa', name: 'Qo‘rg‘ontepa', scope: 'district' },
  { id: 'shahrixon', name: 'Shahrixon', scope: 'district' },
  { id: 'ulugnor', name: 'Ulug‘nor', scope: 'district' },
  { id: 'xonobod', name: 'Xonobod shahar', scope: 'district' },
];

const USERS = buildUsers();

let currentUser = null;
let currentRole = null;
let adminPieChart = null;
let adminLineChart = null;
let workerLineChart = null;
let adminRefreshToken = 0;
const APP_VERSION = '20260430-district-rating-fix';
let pendingPhotos = [];
let editingCheckId = null;
let selectedAdminDate = todayStr();
let selectedWorkerDate = todayStr();
let selectedAdminStartDate = todayStr();
let selectedAdminEndDate = todayStr();
let currentDistrict = 'andijon-shahar';
let currentScope = 'district';
let adminViewMode = 'date';
let workerViewMode = 'date';
let authToken = load('api_token', null);
let remoteGoalsCache = [];
let remoteChecksCache = [];
let resolvedApiBase = load('api_base', window.location.protocol === 'file:' ? 'http://localhost:5500' : '');

function buildUsers() {
  const users = {
    viloyat: {
      admin: { pass: '111223', role: 'region', name: 'Andijon viloyati', district: 'viloyat' }
    }
  };

  DISTRICTS.filter(d => d.scope === 'district').forEach(district => {
    users[district.id] = {
      admin: { pass: '111223', role: 'admin', name: `${district.name} boshliq`, district: district.id }
    };
    for (let i = 1; i <= 8; i++) {
      users[district.id][`ishchi${i}`] = {
        pass: '122333',
        role: 'inspektor',
        name: `${district.name} - Inspektor ${i}`,
        district: district.id
      };
    }
  });

  return users;
}

// ===== STORAGE =====
function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
function load(key, def = null) {
  try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : def; }
  catch { return def; }
}
function removeStored(key) { localStorage.removeItem(key); }

// ===== DATE HELPERS =====
function todayStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function fmtDate(d) { if (!d) return '—'; const [y,m,day] = d.split('-'); return `${day}.${m}.${y}`; }
function fmtTime(ts) { return new Date(ts).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'}); }
function isResolvedCheck(check) {
  return check.status === 'tekshirildi' || (
    check.status === 'kamchilik' &&
    (check.faultCount || 0) > 0 &&
    (check.bartarafCount || 0) >= (check.faultCount || 0)
  );
}
function countResolvedChecks(checks) {
  return checks.filter(isResolvedCheck).length;
}
function isOfflineMode() {
  return window.location.protocol === 'file:';
}
function ensureServerSession() {
  if (authToken || isOfflineMode()) return true;
  alert("Server bilan ulanish yo'q yoki sessiya tugagan. Sahifani yangilang va qayta kiring.");
  doLogout();
  return false;
}

function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escSrc(str) {
  if (str == null) return '';
  return String(str).replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

async function resolveApiBase() {
  if (!isOfflineMode()) return '';

  const candidates = [];
  if (resolvedApiBase) candidates.push(resolvedApiBase);
  for (let port = 5500; port <= 5510; port++) {
    const base = `http://localhost:${port}`;
    if (!candidates.includes(base)) candidates.push(base);
  }

  for (const base of candidates) {
    try {
      const response = await fetch(`${base}/api/health`, { method: 'GET' });
      if (response.ok) {
        resolvedApiBase = base;
        save('api_base', resolvedApiBase);
        return base;
      }
    } catch {}
  }

  throw new Error('Backend topilmadi. `npm start` bilan serverni ishga tushiring.');
}

async function apiFetch(path, options = {}) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const apiBase = await resolveApiBase();

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Server bilan ishlashda xatolik yuz berdi');
  }
  return data;
}

async function syncRemoteState() {
  if (!authToken) return;
  try {
    const [goalsRes, checksRes] = await Promise.all([
      apiFetch('/api/goals/current'),
      apiFetch('/api/checks')
    ]);
    remoteGoalsCache = goalsRes.goals || [];
    remoteChecksCache = checksRes.checks || [];
  } catch (err) {
    // Agar token eskirgan bo'lsa (401) — chiqish
    if (err.message === 'Unauthorized') {
      alert('Sessiya tugagan. Qayta kiring.');
      doLogout();
    }
    throw err;
  }
}

// ===== LOGIN =====
async function doLogin() {
  const districtId = document.getElementById('loginDistrict').value;
  const u = document.getElementById('loginUser').value.trim().toLowerCase();
  const p = document.getElementById('loginPass').value.trim();
  const err = document.getElementById('loginError');

  if (!u || !p) {
    err.textContent = "Login va parolni kiriting!";
    err.classList.remove('hidden');
    setTimeout(() => err.classList.add('hidden'), 3000);
    return;
  }

  authToken = null;
  resolvedApiBase = window.location.protocol === 'file:' ? '' : '';
  remoteGoalsCache = [];
  remoteChecksCache = [];
  removeStored('api_token');
  removeStored('api_base');

  try {
    const loginRes = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ district: districtId, username: u, password: p })
    });

    authToken = loginRes.token || null;
    if (authToken) save('api_token', authToken);

    const remoteUser = loginRes.user || {};
    err.classList.add('hidden');
    currentUser = remoteUser.username || u;
    currentDistrict = remoteUser.district || districtId;
    currentRole = remoteUser.role || 'inspektor';
    currentScope = currentDistrict === 'viloyat' ? 'region' : 'district';
    // District ni saqlash
    save('last_district', currentDistrict);
    save('last_user', currentUser);
    save('last_role', currentRole);
    await syncRemoteState();
    showPage((currentRole === 'worker' || currentRole === 'inspektor') ? 'workerPage' : 'adminPage');
    if (currentRole === 'worker' || currentRole === 'inspektor') await initWorker();
    else await initAdmin();
    return;
  } catch {}

  const districtUsers = USERS[districtId] || {};
  const user = districtUsers[u];
  if (!user || user.pass !== p) {
    err.textContent = "Noto'g'ri login yoki parol!";
    err.classList.remove('hidden');
    document.getElementById('loginPass').value = '';
    setTimeout(() => err.classList.add('hidden'), 3000);
    return;
  }

  err.classList.add('hidden');
  currentUser = u;
  currentDistrict = districtId;
  currentRole = user.role;
  currentScope = currentDistrict === 'viloyat' ? 'region' : 'district';
  // District ni saqlash
  save('last_district', currentDistrict);
  save('last_user', currentUser);
  save('last_role', currentRole);
  showPage((currentRole === 'worker' || currentRole === 'inspektor') ? 'workerPage' : 'adminPage');
  if (currentRole === 'worker' || currentRole === 'inspektor') await initWorker();
  else await initAdmin();
}

function doLogout() {
  currentUser = null; currentRole = null; currentDistrict = null; currentScope = 'district';
  authToken = null;
  remoteGoalsCache = [];
  remoteChecksCache = [];
  removeStored('last_district');
  removeStored('last_user');
  removeStored('last_role');
  removeStored('api_token');
  removeStored('api_base');
  document.getElementById('loginUser').value = '';
  document.getElementById('loginPass').value = '';
  if (adminPieChart) { adminPieChart.destroy(); adminPieChart = null; }
  if (adminLineChart) { adminLineChart.destroy(); adminLineChart = null; }
  if (workerLineChart) { workerLineChart.destroy(); workerLineChart = null; }
  showPage('loginPage');
  initLoginDistricts();
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => { p.classList.remove('active'); p.classList.add('hidden'); });
  const t = document.getElementById(id);
  t.classList.remove('hidden'); t.classList.add('active');
}

function districtNameById(id) {
  const found = DISTRICTS.find(d => d.id === id);
  return found ? found.name : id;
}

function getStoredChecksByScope(scopeDistrict = currentDistrict, scopeType = currentScope) {
  if (authToken) {
    return remoteChecksCache
      .filter(item => scopeType === 'region' || item.district === scopeDistrict)
      .sort((a, b) => (b.time || 0) - (a.time || 0));
  }

  // Load all local checks from any "checks_" key (backwards-compatible) and from new
  // unified key `checks_all`. Deduplicate by `id` so the same check saved in multiple
  // keys doesn't appear twice.
  const map = new Map();
  Object.keys(localStorage).forEach(key => {
    if (!key.startsWith('checks_')) return;
    const items = load(key, []);
    if (!Array.isArray(items)) return;
    items.forEach(item => {
      if (!item || !item.date) return;
      const itemId = String(item.id || '') || `${item.district||''}_${item.worker||''}_${item.date||''}_${item.house||''}`;
      if (!map.has(itemId)) map.set(itemId, item);
    });
  });

  const checks = Array.from(map.values())
    .filter(item => (scopeType === 'region' || item.district === scopeDistrict))
    .sort((a, b) => (b.time || 0) - (a.time || 0));
  return checks;
}

function getLatestChecksDate(scopeDistrict = currentDistrict, scopeType = currentScope) {
  const dates = getStoredChecksByScope(scopeDistrict, scopeType)
    .map(item => item.date)
    .filter(Boolean)
    .sort();
  return dates.length ? dates[dates.length - 1] : todayStr();
}

function initLoginDistricts() {
  const select = document.getElementById('loginDistrict');
  if (!select) return;
  select.innerHTML = DISTRICTS.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
  select.value = currentDistrict || 'andijon-shahar';
  updateLoginHints();
}

function updateLoginHints() {
  const userInput = document.getElementById('loginUser');
  const hint = document.getElementById('loginHint');
  if (userInput && !userInput.value.trim()) userInput.value = 'admin';
  if (hint) hint.textContent = "Admin: admin / 111223 | Inspektor: ishchi1..8 / 122333";
}

function fillQuickLogin(type) {
  const userInput = document.getElementById('loginUser');
  const passInput = document.getElementById('loginPass');
  if (!userInput || !passInput) return;
  if (type === 'worker') {
    userInput.value = 'ishchi1';
    passInput.value = '122333';
  } else {
    userInput.value = 'admin';
    passInput.value = '111223';
  }
}


// ===========================
// ===== INSPEKTOR (WORKER) =====
// ===========================

async function initWorker() {
  if (authToken) await syncRemoteState();
  const fallbackUser = (USERS[currentDistrict] || {})[currentUser];
  document.getElementById('workerNameDisplay').textContent = fallbackUser ? fallbackUser.name : currentUser;
  workerViewMode = 'date';
  selectedWorkerDate = getLatestWorkerChecksDate();
  const picker = document.getElementById('workerDatePicker');
  if (picker) picker.value = selectedWorkerDate;
  updateWorkerViewButtons();
  startClock('topbarDate');
  renderWorkerGoal();
  renderWorkerAnalytics();
  // Always show line chart and view toggle
  document.getElementById('workerLineChart').style.display = 'block';
  document.getElementById('workerLineLegend').style.display = 'block';
  document.getElementById('workerViewDateBtn').style.display = 'inline-block';
  document.getElementById('workerViewAllBtn').style.display = 'inline-block';
  document.getElementById('workerDatePicker').style.display = 'inline-block';
}

function onStatusChange() {
  const val = document.getElementById('checkStatus').value;
  document.getElementById('kamchilikBlock').style.display = val === 'kamchilik' ? 'block' : 'none';
  if (val !== 'kamchilik') {
    document.getElementById('faultNote').value     = '';
    document.getElementById('faultCount').value    = '1';
    document.getElementById('bartarafCount').value = '0';
  }
}

function workerGoalKey() { return `goal_${currentDistrict}_${currentUser}`; }
function workerChecksKey(date) { return `checks_${currentDistrict}_${currentUser}_${date}`; }
function getWorkerGoal() {
  if (authToken) return remoteGoalsCache.find(goal => !goal.completed) || null;
  return load(workerGoalKey(), null);
}
function getAllWorkerChecks() {
  const checks = authToken
    ? remoteChecksCache
    : getStoredChecksByScope(currentDistrict, currentScope);
  return checks
    .filter(item => item.worker === currentUser && item.district === currentDistrict)
    .sort((a, b) => (b.time || 0) - (a.time || 0));
}
function getWorkerChecks(date) {
  return getAllWorkerChecks()
    .filter(item => item.date === date)
    .sort((a, b) => (b.time || 0) - (a.time || 0));
}
function getLatestWorkerChecksDate() {
  const dates = getAllWorkerChecks()
    .map(item => item.date)
    .filter(Boolean)
    .sort();
  return dates.length ? dates[dates.length - 1] : todayStr();
}
function onWorkerDateChange(value) {
  selectedWorkerDate = value || todayStr();
  setWorkerView('date');
}
function setWorkerView(mode) {
  workerViewMode = mode === 'all' ? 'all' : 'date';
  updateWorkerViewButtons();
  renderWorkerAnalytics();
}
function updateWorkerViewButtons() {
  const dateBtn = document.getElementById('workerViewDateBtn');
  const allBtn = document.getElementById('workerViewAllBtn');
  const picker = document.getElementById('workerDatePicker');
  if (picker) picker.disabled = workerViewMode === 'all';
  if (!dateBtn || !allBtn) return;
  if (workerViewMode === 'all') {
    dateBtn.classList.remove('btn-primary'); dateBtn.classList.add('btn-muted');
    allBtn.classList.remove('btn-muted'); allBtn.classList.add('btn-primary');
  } else {
    allBtn.classList.remove('btn-primary'); allBtn.classList.add('btn-muted');
    dateBtn.classList.remove('btn-muted'); dateBtn.classList.add('btn-primary');
  }
}

async function setGoal() {
  const mahalla = document.getElementById('goalMahalla').value.trim();
  const street  = document.getElementById('goalStreet').value.trim();
  const count   = parseInt(document.getElementById('goalCount').value);
  if (!mahalla || !street || !count || count < 1) { alert("Barcha maydonlarni to'ldiring!"); return; }

  if (authToken) {
    try {
      await apiFetch('/api/goals', {
        method: 'POST',
        body: JSON.stringify({ mahalla, street, count })
      });
      await syncRemoteState();
    } catch (error) {
      alert(error.message);
      return;
    }
  } else {
    save(workerGoalKey(), { mahalla, street, count, createdAt: Date.now(), date: todayStr(), completed: false });
  }

  document.getElementById('goalMahalla').value = '';
  document.getElementById('goalStreet').value  = '';
  document.getElementById('goalCount').value   = '';
  renderWorkerGoal();
}

function newGoal() {
  if (!authToken) save(workerGoalKey(), null);
  renderWorkerGoal();
}

// Photo preview
function fileToCompressedBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Fayl rasm emas'));
      return;
    }
    const reader = new FileReader();
    reader.onload = function(ev) {
      const img = new Image();
      img.onload = function() {
        try {
          const MAX = 1200;
          let w = img.width || 800;
          let h = img.height || 600;
          if (w > MAX || h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else       { w = Math.round(w * MAX / h); h = MAX; }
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
        } catch(ex) {
          reject(ex);
        }
      };
      img.onerror = function() { reject(new Error('Rasmni o\'qishda xatolik')); };
      img.src = ev.target.result;
    };
    reader.onerror = function() { reject(new Error('Faylni o\'qishda xatolik')); };
    reader.readAsDataURL(file);
  });
}

async function previewPhoto(e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  const errors = [];
  const newPhotos = [];
  for (const file of files) {
    try {
      newPhotos.push(await fileToCompressedBase64(file));
    } catch(ex) {
      errors.push(file.name + ': ' + (ex.message || 'xatolik'));
    }
  }
  if (newPhotos.length) {
    pendingPhotos = [...pendingPhotos, ...newPhotos];
    renderPendingPhotos();
  }
  e.target.value = '';
  if (errors.length) {
    alert('Quyidagi rasmlar yuklanmadi:\n' + errors.join('\n'));
  }
}

function renderPendingPhotos() {
  const list = document.getElementById('photoPreviewList');
  const wrap = document.getElementById('photoPreviewWrap');
  const uploadLabel = document.getElementById('uploadLabel');
  const uploadLabelText = document.getElementById('uploadLabelText');
  list.innerHTML = pendingPhotos.map((src, index) => `
    <div class="photo-preview-item">
      <img class="photo-preview-thumb" src="${escSrc(src)}" alt="preview ${index + 1}" onclick="openPhotoModal('${escSrc(src)}','Rasm ${index + 1}', pendingPhotos, ${index})"/>
      <button type="button" class="photo-preview-remove" onclick="removePhoto(${index})"><i class="fa-solid fa-xmark"></i></button>
    </div>
  `).join('');
  wrap.style.display = pendingPhotos.length ? 'flex' : 'none';
  uploadLabel.style.display = 'flex';
  if (uploadLabelText) {
    uploadLabelText.textContent = pendingPhotos.length
      ? `${pendingPhotos.length} ta rasm tanlandi, yana qo'shishingiz mumkin`
      : "Rasm tanlang yoki tahrirda yana rasm qo'shing";
  }
}

function removePhoto(index = null) {
  if (typeof index === 'number') pendingPhotos.splice(index, 1);
  else pendingPhotos = [];

  const inp = document.getElementById('checkPhoto');
  inp.value = '';
  try { inp.value = ''; } catch(e) {}
  renderPendingPhotos();
}

function findCheckIndex(checks, checkId) {
  return checks.findIndex(item => String(item.id) === String(checkId));
}

function resetCheckForm() {
  editingCheckId = null;
  document.getElementById('checkHouse').value = '';
  document.getElementById('checkOwner').value = '';
  document.getElementById('checkStatus').value = 'tekshirildi';
  document.getElementById('faultNote').value = '';
  document.getElementById('faultCount').value = '1';
  document.getElementById('bartarafCount').value = '0';
  document.getElementById('kamchilikBlock').style.display = 'none';
  document.getElementById('checkEditBanner').style.display = 'none';
  document.getElementById('checkCancelBtn').style.display = 'none';
  document.getElementById('checkSubmitBtn').innerHTML = '<i class="fa-solid fa-clipboard-check"></i> Qayd Qil';
  removePhoto();
}

function startEditCheck(checkId) {
  const check = getAllWorkerChecks().find(item => String(item.id) === String(checkId));
  if (!check) {
    alert("Tahrirlanadigan qayd topilmadi.");
    return;
  }

  editingCheckId = check.id;
  document.getElementById('checkHouse').value = check.house || '';
  document.getElementById('checkOwner').value = check.owner || '';
  document.getElementById('checkStatus').value = check.status || 'tekshirildi';
  document.getElementById('faultNote').value = check.faultNote || '';
  document.getElementById('faultCount').value = String(check.faultCount || 1);
  document.getElementById('bartarafCount').value = String(check.bartarafCount || 0);
  pendingPhotos = [...getCheckPhotos(check)];
  renderPendingPhotos();
  onStatusChange();
  document.getElementById('checkEditBannerText').textContent = `Uy ${check.house} - ${check.owner}`;
  document.getElementById('checkEditBanner').style.display = 'flex';
  document.getElementById('checkCancelBtn').style.display = 'inline-flex';
  document.getElementById('checkSubmitBtn').innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Tahrirni Saqlash';
  selectedWorkerDate = check.date || selectedWorkerDate;
  const picker = document.getElementById('workerDatePicker');
  if (picker) picker.value = selectedWorkerDate;
  renderWorkerGoal();
  renderWorkerAnalytics();
  document.getElementById('activeGoalSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelEditCheck() {
  resetCheckForm();
  renderWorkerGoal();
}

async function addCheck() {
  const goal = getWorkerGoal();
  const isEditing = editingCheckId !== null;
  const editingCheck = isEditing
    ? getAllWorkerChecks().find(item => String(item.id) === String(editingCheckId))
    : null;
  if (!goal && !isEditing) {
    alert("Avval maqsad qo'ying!");
    return;
  }
  const house  = document.getElementById('checkHouse').value.trim();
  const owner  = document.getElementById('checkOwner').value.trim();
  const status = document.getElementById('checkStatus').value;

  if (!house) { alert("Uy raqamini kiriting!"); return; }
  if (!owner) { alert("Uy egasining ismini kiriting!"); return; }
  if (!status) { alert("Holatni tanlang!"); return; }

  const today  = todayStr();
  const entryDate = isEditing ? (editingCheck?.date || today) : today;
  const checks = getWorkerChecks(entryDate);

  if (checks.find(c =>
    c.house.toLowerCase() === house.toLowerCase() &&
    (!isEditing || String(c.id) !== String(editingCheckId))
  )) {
    alert("Bu uy allaqachon qayd qilingan!"); return;
  }

  // Kamchilik ma'lumotlari
  let faultNote = '', faultCount = 0, bartarafNote = '', bartarafCount = 0;
  if (status === 'kamchilik') {
    faultNote    = document.getElementById('faultNote').value.trim();
    faultCount   = parseInt(document.getElementById('faultCount').value) || 0;
    bartarafCount= parseInt(document.getElementById('bartarafCount').value) || 0;
    if (faultCount < 1) { alert("Aniqlangan kamchilik sonini kiriting!"); return; }
    if (bartarafCount > faultCount) { alert("Bartaraf etilgan soni aniqlangan kamchilikdan ko'p bo'la olmaydi!"); return; }
  }

  const sourceLocation = isEditing ? (editingCheck || goal || {}) : (goal || {});
  const checkPayload = {
    id: isEditing ? editingCheckId : Date.now(),
    house, owner, status,
    faultNote, faultCount,
    bartarafNote, bartarafCount,
    photos:     pendingPhotos.length ? [...pendingPhotos] : [],
    photo:      pendingPhotos[0] || null,
    mahalla:    sourceLocation.mahalla || '',
    street:     sourceLocation.street || '',
    worker:     currentUser,
    workerName: (USERS[currentDistrict] && USERS[currentDistrict][currentUser] ? USERS[currentDistrict][currentUser].name : currentUser),
    district:   currentDistrict,
    districtName: districtNameById(currentDistrict),
    time:       Date.now(),
    date:       entryDate
  };

  if (authToken) {
    try {
      if (isEditing) {
        await apiFetch(`/api/checks/${editingCheckId}`, {
          method: 'PUT',
          body: JSON.stringify(checkPayload)
        });
      } else {
        await apiFetch('/api/checks', {
          method: 'POST',
          body: JSON.stringify(checkPayload)
        });
      }
      await syncRemoteState();
    } catch (error) {
      alert(error.message);
      return;
    }
  } else {
    // Persist into unified local checks list `checks_all` (backwards-compatible)
    const globalKey = 'checks_all';
    const all = load(globalKey, []);
    if (isEditing) {
      const gi = findCheckIndex(all, editingCheckId);
      if (gi === -1) {
        // fallback: try to update in today's per-worker list if present
        const checkIndex = findCheckIndex(checks, editingCheckId);
        if (checkIndex === -1) {
          alert("Tahrirlanadigan qayd topilmadi.");
          resetCheckForm();
          return;
        }
        checks[checkIndex] = { ...checks[checkIndex], ...checkPayload };
        // also push into global
        all.push(checks[checkIndex]);
      } else {
        all[gi] = { ...all[gi], ...checkPayload };
      }
    } else {
      all.push(checkPayload);
    }

    try {
      save(globalKey, all);
    } catch (e) {
      alert("Xatolik: brauzer xotirasi yetmadi. Ko'p rasm yoki katta ma'lumot uchun ilovani server bilan ishga tushiring.");
      return;
    }
  }

  // Reset form
  resetCheckForm();

  const latestChecks = getWorkerChecks(today);
  const done = countResolvedChecks(latestChecks);
  if (goal && done >= goal.count) {
    const g = getWorkerGoal();
    if (g && !authToken) { g.completed = true; save(workerGoalKey(), g); }
  }
  if (!isEditing) {
    selectedWorkerDate = today;
    workerViewMode = 'date';
    const picker = document.getElementById('workerDatePicker');
    if (picker) picker.value = selectedWorkerDate;
    updateWorkerViewButtons();
  }
  renderWorkerGoal();
  renderWorkerAnalytics();
}



function renderWorkerGoal() {
  const goal = getWorkerGoal();
  const today = todayStr();
  const checks = getWorkerChecks(today);
  const done = countResolvedChecks(checks);
  const formTitle = document.getElementById('workerFormTitle');
  const goalInfoPill = document.getElementById('goalInfoPill');
  const setEl = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };

  setEl('wGoal', goal ? goal.count : '-');

  if (goal) {
    const pct = Math.min(100, Math.round((done / goal.count) * 100));
    const pf = document.getElementById('progressFill');
    if (pf) pf.style.width = pct + '%';
    setEl('progressPct', pct + '%');
    setEl('progressLabel', `${goal.mahalla} - ${goal.street}`);
    setEl('goalInfoPill', `${goal.mahalla} | ${goal.street} | ${goal.count} xonadon`);
    if (formTitle) formTitle.textContent = 'Faol Maqsad';
    document.getElementById('goalSection').style.display = 'none';
    document.getElementById('activeGoalSection').style.display = 'block';
    document.getElementById('workerProgressSection').style.display = 'block';
    document.getElementById('goalCompleteMsg').style.display = done >= goal.count ? 'flex' : 'none';
    return;
  }

  if (editingCheckId !== null) {
    const editingCheck = getAllWorkerChecks().find(item => String(item.id) === String(editingCheckId));
    if (formTitle) formTitle.textContent = 'Qayd Tahriri';
    if (goalInfoPill) goalInfoPill.textContent = editingCheck
      ? `${editingCheck.mahalla || '-'} | ${editingCheck.street || '-'} | ${fmtDate(editingCheck.date)}`
      : 'Qayd tahriri';
    document.getElementById('goalSection').style.display = 'none';
    document.getElementById('activeGoalSection').style.display = 'block';
    document.getElementById('workerProgressSection').style.display = 'none';
    document.getElementById('goalCompleteMsg').style.display = 'none';
    return;
  }

  if (formTitle) formTitle.textContent = 'Faol Maqsad';
  if (goalInfoPill) goalInfoPill.textContent = '';
  document.getElementById('goalSection').style.display = 'block';
  document.getElementById('activeGoalSection').style.display = 'none';
  document.getElementById('workerProgressSection').style.display = 'none';
  document.getElementById('goalCompleteMsg').style.display = 'none';
}

function getWorkerVisibleChecks() {
  const activeDate = selectedWorkerDate || todayStr();
  // Always return all old data if 'all' selected
  return workerViewMode === 'all' ? getAllWorkerChecks() : getWorkerChecks(activeDate);
}

function renderWorkerAnalytics() {
  const checks = getWorkerVisibleChecks();
  const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((sum, c) => sum + (c.faultCount || 0), 0);
  const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((sum, c) => sum + (c.bartarafCount || 0), 0);
  const qolgan = Math.max(0, kamchilik - bartaraf);
  const setEl = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };

  setEl('wDone', countResolvedChecks(checks));
  setEl('wFault', kamchilik);
  setEl('wBartaraf', bartaraf);
  setEl('wRemain', qolgan);
  setEl('workerHistoryCount', `${checks.length} ta`);
  setEl(
    'workerHistoryTitle',
    workerViewMode === 'all'
      ? 'Mening barcha tekshiruvlarim'
      : `${fmtDate(selectedWorkerDate || todayStr())} bo\'yicha tekshiruvlar`
  );

  renderWorkerLineChart();
  renderChecklist(checks);
  const searchInput = document.getElementById('workerSearch');
  if (searchInput && searchInput.value.trim()) filterWorkerChecklist();
}

function getWorkerTrendData(days, endDateStr) {
  const result = [];
  const endDate = new Date(`${endDateStr}T00:00:00`);
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate);
    date.setDate(date.getDate() - i);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    result.push({
      label: fmtDate(dateStr).slice(0, 5),
      checked: getWorkerChecks(dateStr).length
    });
  }
  return result;
}

function renderWorkerLineChart() {
  const chartRoot = document.getElementById('workerLineChart');
  if (!chartRoot) return;
  const requestedDate = workerViewMode === 'all' ? getLatestWorkerChecksDate() : (selectedWorkerDate || todayStr());
  let activeDate = requestedDate;
  let trend = getWorkerTrendData(7, activeDate);
  const legend = document.getElementById('workerLineLegend');
  const hasActivity = items => items.some(item => item.checked > 0);

  if (!hasActivity(trend)) {
    const latestDate = getLatestWorkerChecksDate();
    if (latestDate && latestDate !== activeDate) {
      activeDate = latestDate;
      trend = getWorkerTrendData(7, activeDate);
    }
  }

  if (!hasActivity(trend)) {
    if (workerLineChart) {
      workerLineChart.destroy();
      workerLineChart = null;
    }
    chartRoot.innerHTML = `
      <div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text3);font-size:13px">
        ${fmtDate(requestedDate)} uchun ma'lumot yo'q
      </div>
    `;
    if (legend) {
      legend.innerHTML = `<span style="color:var(--text3);font-size:13px">${fmtDate(requestedDate)} uchun ma'lumot yo'q</span>`;
    }
    return;
  }

  chartRoot.innerHTML = '<canvas id="workerLineChartCanvas" aria-label="Worker line chart"></canvas>';
  const canvas = document.getElementById('workerLineChartCanvas');
  if (!canvas) return;
  if (workerLineChart) {
    workerLineChart.destroy();
    workerLineChart = null;
  }

  workerLineChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: trend.map(item => item.label),
      datasets: [{
        label: 'Tekshirilgan xonadonlar',
        data: trend.map(item => item.checked),
        borderColor: 'rgba(59,130,246,1)',
        backgroundColor: 'rgba(59,130,246,0.18)',
        pointBackgroundColor: 'rgba(59,130,246,1)',
        pointBorderColor: '#0f1525',
        pointRadius: 4,
        pointHoverRadius: 5,
        borderWidth: 3,
        fill: false,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { mode: 'index', intersect: false }
      },
      interaction: { mode: 'nearest', intersect: false },
      scales: {
        x: {
          ticks: { color: '#94a3b8', font: { size: 11 } },
          grid: { color: 'rgba(255,255,255,0.06)' }
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: '#94a3b8',
            precision: 0,
            callback: value => Number.isInteger(value) ? value : ''
          },
          grid: { color: 'rgba(255,255,255,0.08)' }
        }
      }
    }
  });

  if (legend) {
    legend.innerHTML = `
      <div class="pie-legend-item"><div class="pie-legend-dot" style="background:#3b82f6"></div>Inspektor tekshirgan xonadonlar</div>
      <div class="pie-legend-item" style="width:100%;justify-content:center;margin-top:4px">
        ${activeDate === requestedDate ? 'Tanlangan sana' : 'Oxirgi faol sana'}
        : <b style="color:var(--text);margin-left:6px">${fmtDate(activeDate)}</b>
      </div>
    `;
  }
}

function renderChecklist(checks) {
  workerAllChecks = checks;
  const el = document.getElementById('workerChecklist');
  if (!checks.length) {
    const emptyLabel = workerViewMode === 'all'
      ? 'Hali tekshiruv qayd etilmagan'
      : `${fmtDate(selectedWorkerDate || todayStr())} uchun tekshiruv yo'q`;
    el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-clipboard"></i>${emptyLabel}</div>`;
    return;
  }
  el.innerHTML = checks.map(c => checkItemHTML(c, false)).join('');
}


function checkItemHTML(c, isAdmin) {
  const isKamchilik = c.status === 'kamchilik';
  const isResolved = isResolvedCheck(c);
  const photos = getCheckPhotos(c);
  const primaryPhoto = photos[0] || null;
  const badgeClass = isResolved ? 'badge-done' : (isKamchilik ? 'badge-fault' : 'badge-done');
  const badgeText = isResolved ? 'Tekshirildi' : (isKamchilik ? 'Kamchilik' : 'Tekshirildi');
  const badgeShort = isResolved ? 'OK' : (isKamchilik ? 'Kamchilik' : 'OK');
  const qolgan = Math.max(0, (c.faultCount || 0) - (c.bartarafCount || 0));

  const thumbHTML = primaryPhoto
    ? `<div class="check-thumb-wrap">
        <img class="${isAdmin ? 'admin-thumb' : 'check-thumb'}" src="${escSrc(primaryPhoto)}" alt="" onclick="openPhotoModal('${escSrc(primaryPhoto)}','Uy ${esc(c.house)}')">
        ${photos.length > 1 ? `<span class="thumb-count-badge">+${photos.length - 1}</span>` : ''}
      </div>`
    : `<div class="${isAdmin ? 'no-admin-thumb' : 'no-thumb'}"><i class="fa-solid fa-image"></i></div>`;

  const photosHTML = photos.length
    ? `<div class="expand-banner-wrap" onclick="openPhotoModal('${escSrc(primaryPhoto)}','Uy ${esc(c.house)}')">
         <img class="expand-banner-img" src="${escSrc(primaryPhoto)}" alt="">
       </div>`
    : '<p style="color:var(--text3);font-size:13px;margin-bottom:8px;padding-left:4px;"><i class="fa-solid fa-image" style="margin-right:6px"></i>Rasm yuklanmagan</p>';

  const otherPhotosHTML = photos.length > 1
    ? `<div class="expand-photo-grid" style="margin-top: 12px;">${photos.slice(1).map((src, index) => `
        <img class="expand-photo" src="${escSrc(src)}" alt="" onclick="openPhotoModal('${escSrc(src)}','Uy ${esc(c.house)} - rasm ${index + 2}')">
      `).join('')}</div>`
    : '';

  const detailGrid = `
    <div class="ndg-grid">
      <div class="ndg-card">
        <span class="ndg-label">HOLAT</span>
        <span class="ndg-value">${badgeText}</span>
      </div>
      <div class="ndg-card">
        <span class="ndg-label">SANA</span>
        <span class="ndg-value">${fmtDate(c.date)}${c.time ? ` ${fmtTime(c.time)}` : ''}</span>
      </div>
      <div class="ndg-card">
        <span class="ndg-label">UY EGASI</span>
        <span class="ndg-value">${esc(c.owner)}</span>
      </div>
      <div class="ndg-card">
        <span class="ndg-label">MAHALLA VA KO'CHA</span>
        <span class="ndg-value">${esc(c.mahalla || '-')} | ${esc(c.street || '-')}</span>
      </div>
      <div class="ndg-card">
        <span class="ndg-label">UY RAQAMI</span>
        <span class="ndg-value">${esc(c.house)}</span>
      </div>
      <div class="ndg-card">
        <span class="ndg-label">RASMLAR</span>
        <span class="ndg-value">${photos.length} ta</span>
      </div>
      ${isAdmin ? `
      <div class="ndg-card">
        <span class="ndg-label">INSPEKTOR</span>
        <span class="ndg-value">${esc(c.workerName || c.worker)}</span>
      </div>
      ` : ''}
    </div>
    ${otherPhotosHTML}
  `;

  return `
    <div class="check-item ${!isResolved && isKamchilik ? 'fault-item' : ''}" id="ci_${isAdmin ? 'admin_' : ''}${c.id}">
      <div class="check-item-top" onclick="toggleCheckItem('ci_${isAdmin ? 'admin_' : ''}${c.id}')">
        ${thumbHTML}
        <div class="check-info">
          <div class="house-num">Uy ${esc(c.house)}</div>
          <div class="owner-name"><i class="fa-solid fa-user" style="font-size:10px;margin-right:4px;color:var(--text3)"></i>${esc(c.owner)}</div>
          <div class="check-meta">${fmtDate(c.date)}</div>
          ${isAdmin ? `<div class="check-meta" style="margin-top:4px"><i class="fa-solid fa-hard-hat" style="margin-right:4px"></i>${esc(c.workerName || c.worker)}</div>` : ''}
        </div>
        <div class="check-item-top-actions">
          ${!isAdmin ? `
          <button type="button" class="btn-small btn-muted check-edit-btn" onclick="event.stopPropagation();startEditCheck('${esc(c.id)}')">
            <i class="fa-solid fa-pen-to-square"></i> Tahrirlash
          </button>
          ` : ''}
          <span class="${badgeClass}">${badgeShort}</span>
          <i class="fa-solid fa-chevron-down expand-icon"></i>
        </div>
      </div>
      <div class="check-expand-body">
        ${photosHTML}
        ${detailGrid}
        ${c.faultNote ? `<div class="fault-note-display check-note-block"><i class="fa-solid fa-pen"></i>${esc(c.faultNote)}</div>` : ''}
        ${isKamchilik ? `
          <div class="kamchilik-summary">
            <div class="ks-item warning"><span class="ks-label">Aniqlangan</span><span class="ks-val">${c.faultCount || 0}</span></div>
            <div class="ks-item success"><span class="ks-label">Bartaraf</span><span class="ks-val">${c.bartarafCount || 0}</span></div>
            <div class="ks-item danger"><span class="ks-label">Qoldi</span><span class="ks-val">${qolgan}</span></div>
          </div>` : ''}
      </div>
    </div>`;
}


function toggleCheckItem(id) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('expanded');
}

// ===== QIDIRUV (WORKER) =====
let workerAllChecks = [];
function filterWorkerChecklist() {
  const el = document.getElementById('workerSearch');
  if (!el) return;
  const q = el.value.trim().toLowerCase();
  if (!q) { renderChecklist(workerAllChecks); return; }
  const filtered = workerAllChecks.filter(c =>
    (c.owner||'').toLowerCase().includes(q) ||
    (c.mahalla||'').toLowerCase().includes(q) ||
    (c.street||'').toLowerCase().includes(q) ||
    (c.house||'').toLowerCase().includes(q) ||
    (c.faultNote||'').toLowerCase().includes(q) ||
    (c.bartarafNote||'').toLowerCase().includes(q)
  );
  renderChecklistFiltered(filtered, q);
}
function renderChecklistFiltered(checks, q) {
  const el = document.getElementById('workerChecklist');
  if (!checks.length) {
    el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>"${esc(q)}" bo'yicha natija topilmadi</div>`;
    return;
  }
  el.innerHTML = checks.map(c => checkItemHTML(c, false)).join('');
}

// ===== QIDIRUV (ADMIN) =====
let adminAllChecks = [];
function filterAdminList() {
  const q = document.getElementById('adminSearch').value.trim().toLowerCase();
  if (!q) {
    renderAdminTodayList(adminAllChecks, {
      viewAll: adminViewMode === 'all',
      date: selectedAdminDate || todayStr()
    });
    return;
  }
  const filtered = adminAllChecks.filter(c =>
    (c.owner||'').toLowerCase().includes(q) ||
    (c.mahalla||'').toLowerCase().includes(q) ||
    (c.street||'').toLowerCase().includes(q) ||
    (c.house||'').toLowerCase().includes(q) ||
    (c.workerName||c.worker||'').toLowerCase().includes(q) ||
    (c.faultNote||'').toLowerCase().includes(q)
  );
  const el = document.getElementById('adminTodayList');
  if (!filtered.length) {
    el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>"${esc(q)}" bo'yicha natija topilmadi</div>`;
    return;
  }
  el.innerHTML = filtered.map(c => checkItemHTML(c, true)).join('');
}

// ===========================
// ===== ADMIN =====
// ===========================

async function initAdmin() {
  if (authToken) await syncRemoteState();
  startClock('adminDate');
  selectedAdminDate = getLatestChecksDate(currentDistrict, currentScope);
  const picker = document.getElementById('adminDatePicker');
  if (picker) picker.value = selectedAdminDate;
  // ensure picker state and buttons reflect current view
  const pickerEl = document.getElementById('adminDatePicker');
  if (pickerEl) pickerEl.disabled = adminViewMode === 'all';
  updateAdminViewButtons();
  const scopeLabel = document.getElementById('adminScopeLabel');
  if (scopeLabel) scopeLabel.textContent = currentScope === 'region' ? 'Andijon viloyati' : districtNameById(currentDistrict);
  syncAdminViewLabels();
  await refreshAdminData();
}

function syncAdminViewLabels() {
  const workersBtn = document.getElementById('workersTabBtn');
  const compareBtn = document.getElementById('compareTabBtn');
  const compareTitle = document.getElementById('compareTitle');
  const compareForm = document.getElementById('compareForm');
  if (workersBtn) workersBtn.innerHTML = currentScope === 'region'
    ? '<i class="fa-solid fa-map"></i> Tumanlar'
    : '<i class="fa-solid fa-users"></i> Inspektorlar';
  if (compareBtn) compareBtn.innerHTML = currentScope === 'region'
    ? '<i class="fa-solid fa-ranking-star"></i> Tumanlar Reytingi'
    : '<i class="fa-solid fa-scale-balanced"></i> Solishtirish';
  if (compareTitle) compareTitle.textContent = currentScope === 'region'
    ? 'Tumanlar Bo\'yicha Taqqoslash'
    : 'Ikki Kunni Solishtirish';
  if (compareForm) compareForm.style.display = currentScope === 'region' ? 'none' : 'flex';
}

function onAdminDateChange(value) {
  selectedAdminDate = value || todayStr();
  setAdminView('date');
}

function onAdminDateRangeChange() {
  const startDate = document.getElementById('adminStartDatePicker').value;
  const endDate = document.getElementById('adminEndDatePicker').value;
  
  if (startDate && endDate) {
    selectedAdminStartDate = startDate;
    selectedAdminEndDate = endDate;
    setAdminView('range');
  }
}

function setAdminView(mode) {
  adminViewMode = mode === 'all' ? 'all' : (mode === 'range' ? 'range' : 'date');
  const picker = document.getElementById('adminDatePicker');
  if (picker) picker.disabled = adminViewMode === 'all';
  updateAdminViewButtons();
  refreshAdminData();
}

function updateAdminViewButtons() {
  const db = document.getElementById('adminViewDateBtn');
  const ab = document.getElementById('adminViewAllBtn');
  if (!db || !ab) return;
  if (adminViewMode === 'all') {
    db.classList.remove('btn-primary'); db.classList.add('btn-muted');
    ab.classList.remove('btn-muted'); ab.classList.add('btn-primary');
  } else {
    ab.classList.remove('btn-primary'); ab.classList.add('btn-muted');
    db.classList.remove('btn-muted'); db.classList.add('btn-primary');
  }
}

function getAllChecksForDate(date) {
  return getStoredChecksByScope(currentDistrict, currentScope)
    .filter(item => item.date === date)
    .sort((a,b) => (b.time || 0) - (a.time || 0));
}

function getChecksForDateByScope(date, scopeDistrict = currentDistrict, scopeType = currentScope) {
  return getStoredChecksByScope(scopeDistrict, scopeType)
    .filter(item => item.date === date)
    .sort((a, b) => (b.time || 0) - (a.time || 0));
}

function getAllChecksForDistrict(districtId, date) {
  return getStoredChecksByScope(districtId, 'district')
    .filter(item => item.date === date)
    .sort((a,b) => (b.time || 0) - (a.time || 0));
}

async function refreshAdminData() {
  const refreshToken = ++adminRefreshToken;
  const scopeDistrict = currentDistrict;
  const scopeType = currentScope;
  const viewMode = adminViewMode;
  const requestedDate = selectedAdminDate || todayStr();
  
  console.log('refreshAdminData:', {
    scopeDistrict,
    scopeType,
    viewMode,
    requestedDate,
    selectedAdminStartDate,
    selectedAdminEndDate
  });
  
  if (authToken) await syncRemoteState();
  if (refreshToken !== adminRefreshToken) return;

  // cumulative/all checks (any date)
  const allChecks = getStoredChecksByScope(scopeDistrict, scopeType);
  const doneAll = countResolvedChecks(allChecks);
  const kamchilikAll = allChecks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
  const bartarafAll = allChecks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
  const qolganAll = Math.max(0, kamchilikAll - bartarafAll);
  const activeWAll = new Set(allChecks.map(c => c.worker)).size;

  // choose view (single date, range, or all)
  const viewAll = viewMode === 'all';
  const viewRange = viewMode === 'range';
  let checks;
  
  if (viewAll) {
    checks = allChecks;
  } else if (viewRange) {
    // Filter by date range
    checks = allChecks.filter(check => {
      return check.date >= selectedAdminStartDate && check.date <= selectedAdminEndDate;
    });
  } else {
    checks = getChecksForDateByScope(requestedDate, scopeDistrict, scopeType);
  }
  const done = countResolvedChecks(checks);
  const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
  const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
  const qolgan = Math.max(0, kamchilik - bartaraf);
  const activeW = new Set(checks.map(c => c.worker)).size;

  let chartActiveDate = requestedDate;
  let trend = getAdminTrendData(7, chartActiveDate, scopeDistrict, scopeType);
  const hasActivity = items => items.some(item => item.checked > 0);
  const latestDate = getLatestChecksDate(scopeDistrict, scopeType);
  if (!hasActivity(trend) && latestDate && latestDate !== chartActiveDate) {
    chartActiveDate = latestDate;
    trend = getAdminTrendData(7, chartActiveDate, scopeDistrict, scopeType);
  }

  // Display either per-date or cumulative numbers depending on view
  document.getElementById('aTodayDone').textContent        = `${viewAll ? doneAll : done}`;
  document.getElementById('aTodayFault').textContent       = `${viewAll ? kamchilikAll : kamchilik}`;
  document.getElementById('aTodayBartaraf').textContent    = `${viewAll ? bartarafAll : bartaraf}`;
  document.getElementById('aTodayRemainFault').textContent = `${viewAll ? qolganAll : qolgan}`;
  document.getElementById('aActiveWorkers').textContent    = `${viewAll ? activeWAll : activeW}`;

  renderAdminLineChart({ requestedDate, activeDate: chartActiveDate, trend });
  renderAdminTodayList(checks, { viewAll, date: requestedDate });
  document.getElementById('todayListCount').textContent = checks.length + ' ta';
  
  // Update chart title based on view mode
  const chartTitle = document.getElementById('adminChartTitle');
  if (chartTitle) {
    if (adminViewMode === 'range') {
      chartTitle.innerHTML = `<i class="fa-solid fa-chart-line"></i> ${selectedAdminStartDate} - ${selectedAdminEndDate} Oralig'idagi Tekshiruvlar`;
    } else if (adminViewMode === 'all') {
      chartTitle.innerHTML = `<i class="fa-solid fa-chart-line"></i> Barcha Davrdagi Tekshiruvlar`;
    } else {
      chartTitle.innerHTML = `<i class="fa-solid fa-chart-line"></i> ${fmtDate(requestedDate)} Uchun Tekshiruvlar`;
    }
  }
  const workersTab = document.getElementById('tab-workers');
  const compareTab = document.getElementById('tab-compare');
  const searchInput = document.getElementById('adminSearch');
  if (searchInput && searchInput.value.trim()) filterAdminList();
  if (compareTab && compareTab.classList.contains('active') && scopeType === 'region') renderRegionCompare();
  // Always render districts rating in overview
  renderDistrictsRating2();
}

  
function showDistrictDetails(districtId) {
  // Switch to district admin mode
  currentDistrict = districtId;
  currentScope = 'district';
  
  // Update scope label
  const scopeLabel = document.getElementById('adminScopeLabel');
  if (scopeLabel) {
    const district = DISTRICTS.find(d => d.id === districtId);
    scopeLabel.textContent = district ? district.name : 'Boshliq';
  }
  
  // Switch to overview tab to show district details
  switchTab('overview');
}

function renderInspectorsRating() {
  const el = document.getElementById('inspectorsRatingGrid');
  const viewAll = adminViewMode === 'all';
  
  // Faqat tuman adminlari uchun inspektorlar reytingi
  if (currentScope === 'region') {
    el.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text2);">Inspektorlar reytingi faqat tuman adminlarida ko\'rsatiladi</div>';
    return;
  }
  
  // Tuman uchun: faqat shu tuman inspektorlari
  const districtUsers = USERS[currentDistrict] || {};
  const inspectors = Object.keys(districtUsers).filter(u => {
    const r = districtUsers[u].role;
    return r === 'worker' || r === 'inspektor';
  });
  
  const displayDate = viewAll ? 'Barcha' : fmtDate(selectedAdminDate || todayStr());
  const inspectorsStats = inspectors.map(u => {
    const allScopeChecks = getStoredChecksByScope(currentDistrict, currentScope).filter(item => item.worker === u);
    const checks = viewAll ? allScopeChecks : allScopeChecks.filter(item => item.date === (selectedAdminDate || todayStr()));
    const done = countResolvedChecks(checks);
    const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
    const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
    const qolgan = Math.max(0, kamchilik - bartaraf);
    const info = districtUsers[u];
    
    return { 
      u, 
      district: currentDistrict,
      districtName: districtNameById(currentDistrict),
      info, 
      checks, 
      done, 
      kamchilik, 
      bartaraf, 
      qolgan 
    };
  }).sort((a,b) => b.done - a.done || a.u.localeCompare(b.u));
  
  // Update inspector count
  document.getElementById('inspectorsCount').textContent = inspectorsStats.length + ' ta';
  
  // Render inspector cards
  el.innerHTML = inspectorsStats.map((inspector, index) => {
    const rank = index + 1;
    
    return `
      <div class="worker-card">
        <div class="worker-card-header">
          <div class="worker-avatar" style="font-size: 28px; font-weight: bold; background: linear-gradient(135deg, var(--primary), var(--accent)); color: white;">${rank}</div>
          <div>
            <div class="worker-card-name">${rank}. ${inspector.info.name}</div>
            <div class="worker-card-today">${inspector.districtName} • ${displayDate}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 28px; font-weight: bold; color: var(--primary);">${inspector.done}</div>
            <div style="font-size: 11px; color: var(--text3);">Tekshirgan</div>
          </div>
        </div>
        <div class="worker-card-body">
          <div class="worker-mini-stats">
            <div class="mini-stat done"><div class="msv">${inspector.done}</div><div class="msl">Tekshirildi</div></div>
            <div class="mini-stat fault"><div class="msv">${inspector.kamchilik}</div><div class="msl">Kamchilik</div></div>
            <div class="mini-stat bartaraf"><div class="msv">${inspector.bartaraf}</div><div class="msl">Bartaraf</div></div>
            <div class="mini-stat qolgan"><div class="msv">${inspector.qolgan}</div><div class="msl">Qoldi</div></div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg2); border-radius: 6px; margin: 8px 0;">
            <span style="font-size: 12px; color: var(--text2);">Jami: ${inspector.checks.length} ta</span>
            <span style="font-size: 12px; color: var(--text2);">Reyting: ${rank}</span>
          </div>
        </div>
      </div>`;
    }).join('');
}

function renderAdminLineChart(state = null) {
  const chartRoot = document.getElementById('adminLineChart');
  if (!chartRoot) return;
  const requestedDate = state?.requestedDate ?? (adminViewMode === 'all' ? getLatestChecksDate(currentDistrict, currentScope) : (selectedAdminDate || todayStr()));
  let activeDate = state?.activeDate ?? requestedDate;
  let trend = state?.trend ?? getAdminTrendData(7, activeDate, currentDistrict, currentScope);
  const legend = document.getElementById('pieChartLegend');
  const hasActivity = items => items.some(item => item.checked > 0);

  if (!state && !hasActivity(trend)) {
    const latestDate = getLatestChecksDate(currentDistrict, currentScope);
    if (latestDate && latestDate !== activeDate) {
      activeDate = latestDate;
      trend = getAdminTrendData(7, activeDate, currentDistrict, currentScope);
    }
  }

  if (!hasActivity(trend)) {
    if (adminLineChart) {
      adminLineChart.destroy();
      adminLineChart = null;
    }
    chartRoot.innerHTML = `
      <div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text3);font-size:13px">
        ${fmtDate(requestedDate)} uchun ma'lumot yo'q
      </div>
    `;
    if (legend) legend.innerHTML =
      `<span style="color:var(--text3);font-size:13px">${fmtDate(requestedDate)} uchun ma'lumot yo'q</span>`;
    return;
  }
  chartRoot.innerHTML = '<canvas id="adminLineChartCanvas" aria-label="Admin line chart"></canvas>';
  const canvas = document.getElementById('adminLineChartCanvas');
  if (!canvas) return;
  if (adminLineChart) {
    adminLineChart.destroy();
    adminLineChart = null;
  }
  adminLineChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: trend.map(item => item.label),
      datasets: [{
        label: 'Tekshirilgan xonadonlar',
        data: trend.map(item => item.checked),
        borderColor: 'rgba(34,197,94,1)',
        backgroundColor: 'rgba(34,197,94,0.2)',
        pointBackgroundColor: 'rgba(34,197,94,1)',
        pointBorderColor: '#0f1525',
        pointRadius: 4,
        pointHoverRadius: 5,
        borderWidth: 3,
        fill: false,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { mode: 'index', intersect: false }
      },
      interaction: { mode: 'nearest', intersect: false },
      scales: {
        x: {
          ticks: { color: '#94a3b8', font: { size: 11 } },
          grid: { color: 'rgba(255,255,255,0.06)' }
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: '#94a3b8',
            precision: 0,
            callback: value => Number.isInteger(value) ? value : ''
          },
          grid: { color: 'rgba(255,255,255,0.08)' }
        }
      }
    }
  });

  if (legend) legend.innerHTML = `
    <div class="pie-legend-item"><div class="pie-legend-dot" style="background:#22c55e"></div>Tekshirilgan xonadonlar</div>
    <div class="pie-legend-item" style="width:100%;justify-content:center;margin-top:4px">
      ${activeDate === requestedDate ? 'Tanlangan sana' : 'Oxirgi faol sana'}
      : <b style="color:var(--text);margin-left:6px">${fmtDate(activeDate)}</b>
    </div>
  `;
}

function buildAdminLineSVG(trend, maxValue) {
  const width = 900;
  const height = 320;
  const padLeft = 52;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const xStep = trend.length > 1 ? innerW / (trend.length - 1) : innerW;
  const y = value => padTop + innerH - (value / maxValue) * innerH;
  const x = index => padLeft + index * xStep;

  const makePath = key => trend.map((item, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(item[key]).toFixed(1)}`).join(' ');
  const grid = Array.from({ length: 5 }, (_, i) => {
    const value = Math.round((maxValue / 4) * (4 - i));
    const gy = padTop + (innerH / 4) * i;
    return `
      <line x1="${padLeft}" y1="${gy}" x2="${width - padRight}" y2="${gy}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <text x="${padLeft - 10}" y="${gy + 4}" fill="#94a3b8" font-size="11" text-anchor="end">${value}</text>
    `;
  }).join('');

  const xLabels = trend.map((item, index) => `
    <text x="${x(index)}" y="${height - 14}" fill="#94a3b8" font-size="11" text-anchor="middle">${item.label}</text>
  `).join('');

  const dots = (key, color) => trend.map((item, index) => `
    <circle cx="${x(index)}" cy="${y(item[key])}" r="3.5" fill="${color}" stroke="#0f1525" stroke-width="1.5"/>
  `).join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="Admin line chart">
      ${grid}
      <path d="${makePath('checked')}" fill="none" stroke="rgba(34,197,94,1)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots('checked', 'rgba(34,197,94,1)')}
      ${xLabels}
    </svg>
  `;
}

function getAdminTrendData(days, endDateStr, scopeDistrict = currentDistrict, scopeType = currentScope) {
  const result = [];
  
  // If range mode, get all dates in range
  if (adminViewMode === 'range') {
    const startDate = new Date(`${selectedAdminStartDate}T00:00:00`);
    const endDate = new Date(`${selectedAdminEndDate}T00:00:00`);
    const allChecks = getStoredChecksByScope(scopeDistrict, scopeType);
    
    // Get unique dates in range
    const datesInRange = [...new Set(allChecks
      .filter(check => check.date >= selectedAdminStartDate && check.date <= selectedAdminEndDate)
      .map(check => check.date)
    )].sort();
    
    datesInRange.forEach(dateStr => {
      const date = new Date(`${dateStr}T00:00:00`);
      const checks = getChecksForDateByScope(dateStr, scopeDistrict, scopeType);
      result.push({
        label: fmtDate(dateStr).slice(0, 5),
        checked: checks.length
      });
    });
    return result;
  }
  
  // Original logic for single date mode
  const endDate = new Date(`${endDateStr}T00:00:00`);
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDate);
    date.setDate(date.getDate() - i);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const checks = getChecksForDateByScope(dateStr, scopeDistrict, scopeType);
    result.push({
      label: fmtDate(dateStr).slice(0, 5),
      checked: checks.length
    });
  }
  return result;
}

function renderAdminTodayList(checks, options = {}) {
  adminAllChecks = checks;
  const el = document.getElementById('adminTodayList');
  const titleEl = document.getElementById('adminListTitle');
  const viewAll = options.viewAll === true;
  const listDate = options.date || selectedAdminDate || todayStr();
  if (titleEl) {
    titleEl.textContent = viewAll
      ? 'Barcha Tekshiruvlar'
      : `${fmtDate(listDate)} Bo'yicha Tekshiruvlar`;
  }
  if (!checks.length) {
    const emptyLabel = viewAll
      ? 'Hali tekshiruv qayd etilmagan'
      : `${fmtDate(listDate)} uchun tekshiruv topilmadi`;
    el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-inbox"></i>${emptyLabel}</div>`;
    return;
  }
  el.innerHTML = checks.map(c => checkItemHTML(c, true)).join('');
}

function renderRegionCompare() {
  const date = selectedAdminDate || todayStr();
  const viewAll = adminViewMode === 'all';
  const el = document.getElementById('compareResult');
  const districts = DISTRICTS
    .filter(d => d.scope === 'district')
    .map(district => {
      const checks = viewAll ? getStoredChecksByScope(district.id, 'district') : getAllChecksForDistrict(district.id, date);
      const done = countResolvedChecks(checks);
      const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
      const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
      return {
        district,
        total: checks.length,
        done,
        kamchilik,
        bartaraf,
        qolgan: Math.max(0, kamchilik - bartaraf)
      };
    })
    .sort((a, b) => b.done - a.done || b.total - a.total);

  el.innerHTML = `
    <div class="region-compare-grid">
      ${districts.map((item, index) => `
        <div class="region-compare-card">
          <div class="region-compare-head">
            <div class="region-rank">${index + 1}</div>
            <div class="region-compare-name">${item.district.name}</div>
          </div>
          <div class="compare-stat-row"><span class="csr-label">Qaydlar</span><span class="csr-value">${item.total}</span></div>
          <div class="compare-stat-row"><span class="csr-label">Tekshirildi</span><span class="csr-value" style="color:var(--green)">${item.done}</span></div>
          <div class="compare-stat-row"><span class="csr-label">Kamchilik</span><span class="csr-value" style="color:var(--yellow)">${item.kamchilik}</span></div>
          <div class="compare-stat-row"><span class="csr-label">Bartaraf</span><span class="csr-value" style="color:var(--cyan)">${item.bartaraf}</span></div>
          <div class="compare-stat-row"><span class="csr-label">Qoldi</span><span class="csr-value" style="color:var(--red)">${item.qolgan}</span></div>
        </div>
      `).join('')}
    </div>
  `;
}

// ===== TAB SWITCHER =====
function switchTab(name, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('active'); c.classList.add('hidden'); });
  if (btn) btn.classList.add('active');
  else document.querySelectorAll('.tab-btn').forEach(b => { if (b.getAttribute('onclick') && b.getAttribute('onclick').includes(name)) b.classList.add('active'); });
  const tc = document.getElementById('tab-' + name);
  tc.classList.remove('hidden'); tc.classList.add('active');
  if (name === 'overview') refreshAdminData();
  if (name === 'districts') renderDistrictsRating2();
  if (name === 'inspectors') renderInspectorsRating();
  if (name === 'compare' && currentScope === 'region') renderRegionCompare();
}


function renderDistrictsRating2() {
  const el = document.getElementById('districtsRatingGrid2');
  const viewAll = adminViewMode === 'all';
  
  let districts = DISTRICTS.filter(d => d.scope === 'district');
  
  // prepare stats so we can show ranking - each district shows only its own data
  const districtStats = districts.map(district => {
    // Get only this district's checks
    let checks;
    if (viewAll) {
      checks = getStoredChecksByScope(district.id, 'district');
    } else if (adminViewMode === 'range') {
      const allDistrictChecks = getStoredChecksByScope(district.id, 'district');
      checks = allDistrictChecks.filter(check => {
        return check.date >= selectedAdminStartDate && check.date <= selectedAdminEndDate;
      });
    } else {
      checks = getAllChecksForDistrict(district.id, selectedAdminDate || todayStr());
    }
    
    // Only count checks that belong to this district
    checks = checks.filter(check => check.district === district.id);
    
    const done = countResolvedChecks(checks);
    const activeWorkers = new Set(checks.map(c => c.worker)).size;
    const completionRate = checks.length > 0 ? (done / checks.length * 100) : 0;
    const ratingScore = Math.round(completionRate * 0.7 + (activeWorkers * 10) * 0.3);
    
    return { 
      district, 
      checks, 
      done, 
      activeWorkers, 
      completionRate, 
      ratingScore 
    };
  }).sort((a,b) => b.ratingScore - a.ratingScore);

  // Render district cards
  el.innerHTML = districtStats.map((ds, index) => {
    const district = ds.district;
    const checks = ds.checks;
    const done = ds.done;
    const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
    const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
    const qolgan = Math.max(0, kamchilik - bartaraf);
    const rank = index + 1;
    const displayDate = viewAll ? 'Barcha' : fmtDate(selectedAdminDate || todayStr());
    
    return `
      <div class="worker-card">
        <div class="worker-card-header">
          <div class="worker-avatar" style="font-size: 28px; font-weight: bold; background: linear-gradient(135deg, var(--primary), var(--accent)); color: white;">${rank}</div>
          <div>
            <div class="worker-card-name">${rank}. ${district.name}</div>
            <div class="worker-card-today">${displayDate} • ${ds.activeWorkers} ta inspektor</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 28px; font-weight: bold; color: var(--primary);">${ds.ratingScore}</div>
            <div style="font-size: 11px; color: var(--text3);">Reyting</div>
          </div>
        </div>
        <div class="worker-card-body">
          <div class="worker-mini-stats">
            <div class="mini-stat done"><div class="msv">${done}</div><div class="msl">Tekshirildi</div></div>
            <div class="mini-stat fault"><div class="msv">${kamchilik}</div><div class="msl">Kamchilik</div></div>
            <div class="mini-stat bartaraf"><div class="msv">${bartaraf}</div><div class="msl">Bartaraf</div></div>
            <div class="mini-stat qolgan"><div class="msv">${qolgan}</div><div class="msl">Qoldi</div></div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg2); border-radius: 6px; margin: 8px 0;">
            <span style="font-size: 12px; color: var(--text2);">Bajarilishi: ${ds.completionRate.toFixed(1)}%</span>
            <span style="font-size: 12px; color: var(--text2);">Jami: ${checks.length} ta</span>
          </div>
        </div>
      </div>`;
    }).join('');
}

// ===== COMPARE =====
function doCompare() {
  const d1 = document.getElementById('cDate1').value;
  const d2 = document.getElementById('cDate2').value;
  const el = document.getElementById('compareResult');
  if (!d1 || !d2) { el.innerHTML = '<p style="color:var(--red);padding:12px">Iltimos ikki sanani tanlang!</p>'; return; }
  if (d1 === d2)   { el.innerHTML = '<p style="color:var(--yellow);padding:12px">Turli kunlarni tanlang!</p>'; return; }

  const c1 = getAllChecksForDate(d1), c2 = getAllChecksForDate(d2);
  const s1 = calcStats(c1), s2 = calcStats(c2);
  const w  = s1.done >= s2.done ? 1 : 2;

  el.innerHTML = `
    <div class="compare-grid">
      <div class="compare-col ${w===1?'compare-winner':''}">
        <div class="compare-col-header">${fmtDate(d1)} ${w===1?'🏆':''}</div>
        <div class="compare-col-body">${statsHTML(s1)}</div>
      </div>
      <div class="compare-vs">VS</div>
      <div class="compare-col ${w===2?'compare-winner':''}">
        <div class="compare-col-header">${fmtDate(d2)} ${w===2?'🏆':''}</div>
        <div class="compare-col-body">${statsHTML(s2)}</div>
      </div>
    </div>`;
}

function calcStats(checks) {
  const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
  const bartaraf  = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
  return {
    total:    checks.length,
    done:     countResolvedChecks(checks),
    kamchilik,
    bartaraf,
    qolgan:   Math.max(0, kamchilik - bartaraf),
    workers:  new Set(checks.map(c=>c.worker)).size,
    mahallas: [...new Set(checks.map(c=>c.mahalla))].filter(Boolean)
  };
}

function statsHTML(s) {
  return `
    <div class="compare-stat-row"><span class="csr-label">Qaydlar</span><span class="csr-value">${s.total}</span></div>
    <div class="compare-stat-row"><span class="csr-label">✅ Tekshirildi</span><span class="csr-value" style="color:var(--green)">${s.done}</span></div>
    <div class="compare-stat-row"><span class="csr-label">⚠️ Aniql. kamchilik</span><span class="csr-value" style="color:var(--yellow)">${s.kamchilik}</span></div>
    <div class="compare-stat-row"><span class="csr-label">✔️ Bartaraf etildi</span><span class="csr-value" style="color:var(--cyan)">${s.bartaraf}</span></div>
    <div class="compare-stat-row"><span class="csr-label">🔴 Qoldi</span><span class="csr-value" style="color:var(--red)">${s.qolgan}</span></div>
    <div class="compare-stat-row"><span class="csr-label">👷 Inspektorlar</span><span class="csr-value">${s.workers}</span></div>
    <div class="compare-stat-row"><span class="csr-label">🏘 Mahallalar</span><span class="csr-value" style="font-size:12px;color:var(--text2)">${s.mahallas.join(', ')||'—'}</span></div>`;
}

// ===== PHOTO MODAL =====
function openPhotoModal(src, caption, allImages = null, index = 0) {
  // If allImages is provided, use it for navigation
  if (Array.isArray(allImages) && allImages.length > 0) {
    photoModalImages = allImages;
    photoModalIndex = index;
  } else {
    photoModalImages = [src];
    photoModalIndex = 0;
  }
  updatePhotoModal();
  document.getElementById('photoModal').style.display = 'flex';
}

function updatePhotoModal() {
  const img = document.getElementById('photoModalImg');
  const captionDiv = document.getElementById('photoModalCaption');
  const prevBtn = document.getElementById('photoModalPrev');
  const nextBtn = document.getElementById('photoModalNext');
  if (!img) return;
  img.src = photoModalImages[photoModalIndex];
  captionDiv.textContent = `Rasm ${photoModalIndex + 1} / ${photoModalImages.length}`;
  prevBtn.style.display = photoModalImages.length > 1 && photoModalIndex > 0 ? 'block' : 'none';
  nextBtn.style.display = photoModalImages.length > 1 && photoModalIndex < photoModalImages.length - 1 ? 'block' : 'none';
}

function prevPhoto() {
  if (photoModalIndex > 0) {
    photoModalIndex--;
    updatePhotoModal();
  }
}

function nextPhoto() {
  if (photoModalIndex < photoModalImages.length - 1) {
    photoModalIndex++;
    updatePhotoModal();
  }
}

function closePhotoModal() {
  document.getElementById('photoModal').style.display = 'none';
  photoModalImages = [];
  photoModalIndex = 0;
}

// Patch renderPendingPhotos to use navigation
const origRenderPendingPhotos = renderPendingPhotos;
renderPendingPhotos = function() {
  const list = document.getElementById('photoPreviewList');
  const wrap = document.getElementById('photoPreviewWrap');
  const uploadLabel = document.getElementById('uploadLabel');
  const uploadLabelText = document.getElementById('uploadLabelText');
  list.innerHTML = pendingPhotos.map((src, index) => `
    <div class="photo-preview-item">
      <img class="photo-preview-thumb" src="${escSrc(src)}" alt="preview ${index + 1}" onclick="openPhotoModal('${escSrc(src)}','Rasm ${index + 1}', pendingPhotos, ${index})"/>
      <button type="button" class="photo-preview-remove" onclick="removePhoto(${index})"><i class="fa-solid fa-xmark"></i></button>
    </div>
  `).join('');
  wrap.style.display = pendingPhotos.length ? 'flex' : 'none';
  uploadLabel.style.display = 'flex';
  if (uploadLabelText) {
    uploadLabelText.textContent = pendingPhotos.length
      ? `${pendingPhotos.length} ta rasm tanlandi, yana qo'shishingiz mumkin`
      : "Rasm tanlang yoki tahrirda yana rasm qo'shing";
  }
};

// Patch checkItemHTML to use navigation for checklist images
function getCheckPhotos(c) {
  return Array.isArray(c.photos) && c.photos.length ? c.photos : (c.photo ? [c.photo] : []);
}

// ===== KEYBOARD =====
document.addEventListener('DOMContentLoaded', () => {
  const storedVersion = load('app_version', null);
  if (storedVersion !== APP_VERSION) {
    authToken = null;
    resolvedApiBase = window.location.protocol === 'file:' ? '' : '';
    removeStored('api_token');
    removeStored('api_base');
    save('app_version', APP_VERSION);
  }
  
  // Saqlangan district ni yuklash
  const savedDistrict = load('last_district', null);
  if (savedDistrict) {
    currentDistrict = savedDistrict;
    currentScope = currentDistrict === 'viloyat' ? 'region' : 'district';
  }
  
  initLoginDistricts();
  document.getElementById('loginPass').addEventListener('keydown', e => { if (e.key==='Enter') doLogin(); });
  document.getElementById('loginUser').addEventListener('keydown', e => { if (e.key==='Enter') document.getElementById('loginPass').focus(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePhotoModal();
    if (e.key === 'Enter' && document.activeElement === document.getElementById('checkHouse')) addCheck();
  });
});
