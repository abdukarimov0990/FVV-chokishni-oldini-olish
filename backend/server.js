const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { startTelegramBot, stopTelegramBot, notifyParentAboutStudent } = require('./telegram');
const { sendSms, isSmsEnabled, buildCaughtMessage } = require('./sms');

const DEFAULT_PORT = Number(process.env.PORT || 5500);
const MAX_PORT_ATTEMPTS = 10;
const DATA_FILE = path.join(__dirname, 'data.json');
const ROOT_DIR = path.join(__dirname, '..');
const UPLOAD_DIR = path.join(ROOT_DIR, 'uploads');
const HOST = process.env.HOST || '0.0.0.0';

const DISTRICTS = [
  { id: 'viloyat', name: 'Andijon viloyati', scope: 'region' },
  { id: 'andijon-shahar', name: 'Andijon shahar', scope: 'district' },
  { id: 'andijon-tuman', name: 'Andijon tuman', scope: 'district' },
  { id: 'asaka', name: 'Asaka', scope: 'district' },
  { id: 'baliqchi', name: 'Baliqchi', scope: 'district' },
  { id: 'boz', name: 'Boz', scope: 'district' },
  { id: 'buloqboshi', name: 'Buloqboshi', scope: 'district' },
  { id: 'izboskan', name: 'Izboskan', scope: 'district' },
  { id: 'jalakuduk', name: 'Jalaquduq', scope: 'district' },
  { id: 'xojabod', name: 'Xojaobod', scope: 'district' },
  { id: 'marhamat', name: 'Marhamat', scope: 'district' },
  { id: 'oltinkol', name: 'Oltinko‘l', scope: 'district' },
  { id: 'paxtaobod', name: 'Paxtaobod', scope: 'district' },
  { id: 'qorgontepa', name: 'Qorgontepa', scope: 'district' },
  { id: 'shahrixon', name: 'Shahrixon', scope: 'district' },
  { id: 'ulugnor', name: 'Ulugnor', scope: 'district' },
  { id: 'xonobod', name: 'Xonobod', scope: 'district' }
];

const ADMIN_PASSWORDS = ['111223', '123456'];
const WORKER_PASSWORDS = ['122333', '123456'];
// Choralar — barcha inspektorlar uchun umumiy ro'yxat (yangi qo'shilsa hammaga ko'rinadi)
const DEFAULT_MEASURES = ['Oila a\'zosi ogohlantirildi', 'Tushuntirish ishlari o\'tkazildi'];
const USERS = buildUsers();
const sessions = new Map();

function buildUsers() {
  const users = {
    viloyat: {
      admin: {
        username: 'admin',
        password: ADMIN_PASSWORDS[0],
        role: 'region',
        name: 'Andijon viloyati',
        district: 'viloyat'
      }
    }
  };

  for (const district of DISTRICTS.filter(item => item.scope === 'district')) {
    users[district.id] = {
      admin: {
        username: 'admin',
        password: ADMIN_PASSWORDS[0],
        role: 'admin',
        name: `${district.name} boshliq`,
        district: district.id
      }
    };

    for (let i = 1; i <= 8; i++) {
      const username = `ishchi${i}`;
      users[district.id][username] = {
        username,
        password: WORKER_PASSWORDS[0],
        role: 'inspektor',
        name: `${district.name} - Ishchi ${i}`,
        district: district.id
      };
    }
  }

  return users;
}

function resolveUserByLogin(districtId, username) {
  const districtUsers = USERS[districtId] || {};
  if (districtUsers[username]) return districtUsers[username];

  if (username === 'viloyat_admin' && districtUsers.admin) {
    return districtUsers.admin;
  }

  const legacyAdminMatch = username.match(/_admin$/);
  if (legacyAdminMatch && districtUsers.admin) {
    return districtUsers.admin;
  }

  const legacyWorkerMatch = username.match(/ishchi(\d+)$/);
  if (legacyWorkerMatch) {
    const modernWorker = `ishchi${legacyWorkerMatch[1]}`;
    if (districtUsers[modernWorker]) return districtUsers[modernWorker];
  }

  return null;
}

function isValidPassword(user, inputPassword) {
  const password = String(inputPassword || '').trim();
  if (!password) return false;
  if (user.role === 'inspektor' || user.role === 'worker') {
    return WORKER_PASSWORDS.includes(password);
  }
  return ADMIN_PASSWORDS.includes(password);
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ goals: [], checks: [], schools: [], schoolStructures: {} }, null, 2), 'utf8');
  }
}

function normalizeDb(db) {
  if (!Array.isArray(db.schools)) db.schools = [];
  if (!db.schoolStructures || typeof db.schoolStructures !== 'object') db.schoolStructures = {};
  if (!Array.isArray(db.measures)) db.measures = DEFAULT_MEASURES.slice();
  if (!Array.isArray(db.adults)) db.adults = []; // 18 yoshdan katta, maktabda yo'q shaxslar
  // Migrate old structure to new format (no divisions)
  for (const schoolId of Object.keys(db.schoolStructures)) {
    const structure = db.schoolStructures[schoolId];
    if (structure.divisions && Array.isArray(structure.divisions)) {
      // Keep classes and students, remove divisions
      structure.classes = structure.classes || [];
      structure.students = structure.students || [];
      delete structure.divisions;
    }
  }
  return db;
}

function readDbNormalized() {
  return normalizeDb(readDb());
}

function getSchoolKey(type, schoolNumber, schoolName) {
  if (type === 'davlat') return String(schoolNumber || '').trim();
  return String(schoolName || '').trim().toLowerCase();
}

function getSchoolDisplayName(type, schoolNumber, schoolName) {
  if (type === 'davlat') return `${String(schoolNumber || '').trim()}-maktab`;
  return String(schoolName || '').trim();
}

function findSchoolByCredentials(districtId, username, password) {
  const db = readDbNormalized();
  const u = String(username || '').trim().toLowerCase();
  const p = String(password || '').trim();
  return db.schools.find(school =>
    school.district === districtId &&
    String(school.username || '').toLowerCase() === u &&
    school.password === p
  ) || null;
}

function findDuplicateSchool(db, districtId, type, schoolKey) {
  return db.schools.find(school =>
    school.district === districtId &&
    school.type === type &&
    school.schoolKey === schoolKey
  );
}

function getSchoolStructure(db, schoolId) {
  const structure = db.schoolStructures[schoolId];
  if (!structure) {
    return { classes: [], students: [] };
  }
  return {
    classes: Array.isArray(structure.classes) ? structure.classes : [],
    students: Array.isArray(structure.students) ? structure.students : []
  };
}

function setSchoolStructure(db, schoolId, structure) {
  db.schoolStructures[schoolId] = {
    classes: structure.classes || [],
    students: structure.students || []
  };
}

function filterSchoolsByDistrict(db, districtId) {
  return db.schools.filter(school => school.district === districtId);
}

function tsToDate(ts) {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getScopeSchools(db, session, districtId) {
  if (districtId) return filterSchoolsByDistrict(db, districtId);
  if (session.role === 'region') return db.schools;
  return filterSchoolsByDistrict(db, session.district);
}

function collectCaughtStudents(db, session, options = {}) {
  const { date, dateFrom, dateTo, districtId, inspectorId } = options;
  const schools = getScopeSchools(db, session, districtId);
  const results = [];

  schools.forEach(school => {
    const structure = getSchoolStructure(db, school.id);
    structure.students.forEach(student => {
      if (!student.inspectorUpdatedAt) return;
      const inspector = student.inspectorId || '';
      if (inspectorId && inspector !== inspectorId) return;
      if ((session.role === 'inspektor' || session.role === 'worker') && !inspectorId && inspector !== session.username) return;

      const recordDate = tsToDate(student.inspectorUpdatedAt);
      if (date && recordDate !== date) return;
      if (dateFrom && recordDate < dateFrom) return;
      if (dateTo && recordDate > dateTo) return;

      const klass = structure.classes.find(item => item.id === student.classId);
      results.push({
        ...student,
        schoolId: school.id,
        schoolName: school.displayName,
        district: school.district,
        districtName: school.districtName,
        className: klass?.name || '',
        subsection: student.subsection || '',
        date: recordDate
      });
    });
  });

  return results.sort((a, b) => (b.inspectorUpdatedAt || 0) - (a.inspectorUpdatedAt || 0));
}

function statsFromCaught(caught, registeredSchools) {
  const ages = caught.map(s => Number(s.age)).filter(a => a > 0);
  const activeSchools = new Set(caught.map(s => s.schoolId)).size;
  return {
    total: caught.length,
    schools: registeredSchools,
    activeSchools,
    mahallas: new Set(caught.map(s => s.classId).filter(Boolean)).size,
    workers: new Set(caught.map(s => s.inspectorId).filter(Boolean)).size,
    avgAge: ages.length ? Math.round(ages.reduce((sum, a) => sum + a, 0) / ages.length) : 0
  };
}

function getSchoolTrend(db, session, endDate, days, options = {}) {
  const trend = [];
  const end = new Date(`${endDate}T00:00:00`);
  for (let i = days - 1; i >= 0; i--) {
    const current = new Date(end);
    current.setDate(current.getDate() - i);
    const date = tsToDate(current.getTime());
    const caught = collectCaughtStudents(db, session, { ...options, date });
    const registered = getScopeSchools(db, session, options.districtId).length;
    trend.push({
      date,
      label: date.slice(5),
      ...statsFromCaught(caught, registered)
    });
  }
  return trend;
}

function getDistrictSchoolStats(db, session, date) {
  return DISTRICTS
    .filter(item => item.scope === 'district')
    .map(district => {
      const caught = collectCaughtStudents(db, session, { districtId: district.id, date });
      const registered = filterSchoolsByDistrict(db, district.id).length;
      return {
        districtId: district.id,
        districtName: district.name,
        ...statsFromCaught(caught, registered)
      };
    })
    .sort((a, b) => b.total - a.total || b.schools - a.schools);
}

function getInspectorSchoolStats(db, session, date) {
  const districtId = session.role === 'region' ? null : session.district;
  const schools = districtId ? filterSchoolsByDistrict(db, districtId) : db.schools;
  const inspectorIds = new Set();

  schools.forEach(school => {
    const structure = getSchoolStructure(db, school.id);
    structure.students.forEach(student => {
      if (student.inspectorId) inspectorIds.add(student.inspectorId);
    });
  });

  return Array.from(inspectorIds).map(inspectorId => {
    const caught = collectCaughtStudents(db, session, {
      districtId: districtId || undefined,
      inspectorId,
      date
    });
    const district = districtId || 'viloyat';
    const user = resolveUserByLogin(district, inspectorId);
    return {
      worker: inspectorId,
      workerName: user?.name || caught[0]?.inspectorName || inspectorId,
      ...statsFromCaught(caught, getScopeSchools(db, session, districtId).length)
    };
  }).sort((a, b) => b.total - a.total);
}

function saveStudentPhoto(db, photo, studentId) {
  return savePhotoValue(db, photo, `student-${studentId}`);
}

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function readDb() {
  ensureDataFile();
  return normalizeDb(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
}

function writeDb(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function getIncomingPhotos(body) {
  if (Array.isArray(body.photos)) return body.photos;
  if (typeof body.photo === 'string' && body.photo.trim()) return [body.photo.trim()];
  return [];
}

function decodeBase64Image(value) {
  const match = String(value || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const mime = match[1].toLowerCase();
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg'
  };

  return {
    ext: extMap[mime] || mime.split('/')[1].replace(/[^a-z0-9]+/gi, '') || 'jpg',
    buffer: Buffer.from(match[2], 'base64')
  };
}

function savePhotoValue(db, photo, checkId) {
  const value = String(photo || '').trim();
  if (!value) return null;
  if (value.startsWith('/uploads/')) return value;
  if (/^https?:\/\//i.test(value)) return value;

  const decoded = decodeBase64Image(value);
  if (!decoded) return null;

  ensureUploadDir();
  const fileName = `${checkId}-${Date.now()}-${crypto.randomUUID()}.${decoded.ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), decoded.buffer);
  return `/uploads/${fileName}`;
}

function persistPhotos(db, body, checkId) {
  return getIncomingPhotos(body)
    .map(photo => savePhotoValue(db, photo, checkId))
    .filter(Boolean);
}

function resolveUploadFile(publicPath) {
  const relativePath = String(publicPath || '').replace(/^\/+/, '');
  const filePath = path.join(ROOT_DIR, relativePath);
  return filePath.startsWith(UPLOAD_DIR) ? filePath : null;
}

function cleanupRemovedUploads(previousPhotos, nextPhotos) {
  const keep = new Set((nextPhotos || []).filter(photo => typeof photo === 'string' && photo.startsWith('/uploads/')));
  for (const photo of previousPhotos || []) {
    if (typeof photo !== 'string' || !photo.startsWith('/uploads/') || keep.has(photo)) continue;
    const filePath = resolveUploadFile(photo);
    if (filePath && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch {}
    }
  }
}

function todayStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function districtNameById(id) {
  const district = DISTRICTS.find(item => item.id === id);
  return district ? district.name : id;
}

function isResolvedCheck(check) {
  return !!check;
}

function calcStats(checks) {
  const ages = checks.map(c => Number(c.age)).filter(a => a > 0);
  return {
    total: checks.length,
    mahallas: new Set(checks.map(c => c.mahalla).filter(Boolean)).size,
    schools: new Set(checks.map(c => c.school).filter(Boolean)).size,
    workers: new Set(checks.map(c => c.worker)).size,
    avgAge: ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : 0,
    activeWorkers: new Set(checks.map(item => item.worker)).size
  };
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  });
  res.end(JSON.stringify(data));
}

function notFound(res) {
  sendJson(res, 404, { error: 'Not found' });
}

function unauthorized(res) {
  sendJson(res, 401, { error: 'Unauthorized' });
}

function badRequest(res, message) {
  sendJson(res, 400, { error: message });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.join(ROOT_DIR, safePath);
  if (!filePath.startsWith(ROOT_DIR)) return notFound(res);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return notFound(res);

  const ext = path.extname(filePath).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  };

  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function parseAuth(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  return sessions.get(token) || null;
}

function requireAuth(req, res) {
  const session = parseAuth(req);
  if (!session) {
    unauthorized(res);
    return null;
  }
  return session;
}

function filterChecksByScope(checks, session, date) {
  return checks.filter(check => {
    if (date && check.date !== date) return false;
    if (session.role === 'region') return true;
    if (session.role === 'admin') return check.district === session.district;
    // treat 'inspektor' same as legacy 'worker'
    if (session.role === 'worker' || session.role === 'inspektor') {
      return check.district === session.district && check.worker === session.username;
    }
    return false;
  });
}

function filterGoalsByScope(goals, session) {
  if (session.role === 'region') return goals;
  if (session.role === 'admin') return goals.filter(goal => goal.district === session.district);
  // 'inspektor' users should see their own goals as workers do
  if (session.role === 'worker' || session.role === 'inspektor') {
    return goals.filter(goal => goal.district === session.district && goal.worker === session.username);
  }
  return [];
}

function getTrend(checks, endDate, days) {
  const trend = [];
  const end = new Date(`${endDate}T00:00:00`);
  for (let i = days - 1; i >= 0; i--) {
    const current = new Date(end);
    current.setDate(current.getDate() - i);
    const date = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
    const currentChecks = checks.filter(item => item.date === date);
    trend.push({
      date,
      label: date.slice(5),
      ...calcStats(currentChecks)
    });
  }
  return trend;
}

function getDistrictOverview(checks, date) {
  return DISTRICTS
    .filter(item => item.scope === 'district')
    .map(district => {
      const districtChecks = checks.filter(check => check.district === district.id && (!date || check.date === date));
      return {
        districtId: district.id,
        districtName: district.name,
        ...calcStats(districtChecks)
      };
    })
    .sort((a, b) => b.total - a.total || b.mahallas - a.mahallas);
}

function handleLogin(req, res) {
  parseBody(req).then(body => {
    const districtId = body.district;
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    const school = findSchoolByCredentials(districtId, username, password);
    if (school) {
      const token = crypto.randomUUID();
      const session = {
        token,
        username: school.username,
        role: 'school',
        district: school.district,
        districtName: districtNameById(school.district),
        name: school.displayName,
        schoolId: school.id,
        schoolName: school.displayName,
        schoolType: school.type
      };
      sessions.set(token, session);
      return sendJson(res, 200, { token, user: session });
    }

    const user = resolveUserByLogin(districtId, username);

    if (!user || !isValidPassword(user, password)) {
      return unauthorized(res);
    }

    const token = crypto.randomUUID();
    const session = {
      token,
      username: user.username,
      role: user.role,
      district: user.district,
      districtName: districtNameById(user.district),
      name: user.name
    };

    sessions.set(token, session);
    sendJson(res, 200, { token, user: session });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleSchoolRegister(req, res) {
  parseBody(req).then(body => {
    const districtId = String(body.district || '').trim();
    const type = body.type === 'xususiy' ? 'xususiy' : 'davlat';
    const schoolNumber = String(body.schoolNumber || '').trim();
    const schoolName = String(body.schoolName || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!districtId || !username || !password) {
      return badRequest(res, 'Tuman, login va parol majburiy');
    }
    if (type === 'davlat' && !schoolNumber) {
      return badRequest(res, 'Maktab raqamini kiriting');
    }
    if (type === 'xususiy' && !schoolName) {
      return badRequest(res, 'Maktab nomini kiriting');
    }
    if (!DISTRICTS.find(item => item.id === districtId && item.scope === 'district')) {
      return badRequest(res, 'Tuman noto\'g\'ri');
    }

    const schoolKey = getSchoolKey(type, schoolNumber, schoolName);
    const db = readDbNormalized();

    if (findDuplicateSchool(db, districtId, type, schoolKey)) {
      return badRequest(res, 'Bu maktab ushbu tumanda allaqachon ro\'yxatdan o\'tgan');
    }
    if (db.schools.some(school => school.district === districtId && String(school.username).toLowerCase() === username)) {
      return badRequest(res, 'Bu login band');
    }

    const school = {
      id: crypto.randomUUID(),
      district: districtId,
      districtName: districtNameById(districtId),
      type,
      schoolKey,
      schoolNumber: type === 'davlat' ? schoolNumber : null,
      schoolName: type === 'xususiy' ? schoolName : null,
      displayName: getSchoolDisplayName(type, schoolNumber, schoolName),
      username,
      password,
      createdAt: Date.now()
    };

    db.schools.push(school);
    setSchoolStructure(db, school.id, { divisions: [], classes: [], students: [] });
    writeDb(db);
    sendJson(res, 201, { school: { id: school.id, displayName: school.displayName } });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleGetSchoolStructure(req, res, session, schoolId) {
  const db = readDbNormalized();
  const school = db.schools.find(item => item.id === schoolId);
  if (!school) return notFound(res);

  const canView =
    (session.role === 'school' && session.schoolId === schoolId) ||
    (session.role === 'inspektor' || session.role === 'worker') && session.district === school.district ||
    (session.role === 'admin' && session.district === school.district) ||
    session.role === 'region';

  if (!canView) return unauthorized(res);

  const structure = getSchoolStructure(db, schoolId);
  sendJson(res, 200, { school, structure });
}

function handleUpdateSchoolStructure(req, res, session) {
  if (session.role !== 'school') return unauthorized(res);

  parseBody(req).then(body => {
    const db = readDbNormalized();
    const school = db.schools.find(item => item.id === session.schoolId);
    if (!school) return notFound(res);

    const current = getSchoolStructure(db, session.schoolId);
    const next = {
      divisions: Array.isArray(body.divisions) ? body.divisions : current.divisions,
      classes: Array.isArray(body.classes) ? body.classes : current.classes,
      students: Array.isArray(body.students) ? body.students : current.students
    };

    setSchoolStructure(db, session.schoolId, next);
    writeDb(db);
    sendJson(res, 200, { structure: next });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleUpdateStudent(req, res, session, studentId) {
  parseBody(req).then(body => {
    const db = readDbNormalized();
    let targetSchoolId = null;
    let targetStudent = null;
    let targetStructure = null;

    for (const school of db.schools) {
      const structure = getSchoolStructure(db, school.id);
      const student = structure.students.find(item => String(item.id) === String(studentId));
      if (student) {
        targetSchoolId = school.id;
        targetStudent = student;
        targetStructure = structure;
        break;
      }
    }

    if (!targetStudent) return notFound(res);
    const school = db.schools.find(item => item.id === targetSchoolId);

    const isSchoolEditor = session.role === 'school' && session.schoolId === targetSchoolId;
    const isInspectorEditor =
      (session.role === 'inspektor' || session.role === 'worker' || session.role === 'admin' || session.role === 'region') &&
      (session.role === 'region' || session.district === school.district);

    if (!isSchoolEditor && !isInspectorEditor) return unauthorized(res);

    const firstName = String(body.firstName ?? targetStudent.firstName ?? '').trim();
    const lastName = String(body.lastName ?? targetStudent.lastName ?? '').trim();
    const age = Number(body.age ?? targetStudent.age);
    const parentName = String(body.parentName ?? targetStudent.parentName ?? '').trim();
    const parentPhone = String(body.parentPhone ?? targetStudent.parentPhone ?? '').trim();
    const caughtLocation = String(body.caughtLocation ?? targetStudent.caughtLocation ?? '').trim();
    // Ushlangan joyi (ixtiyoriy): mahalla, ko'cha va suv havzasi nomi
    const mahalla = String(body.mahalla ?? targetStudent.mahalla ?? '').trim();
    const street = String(body.street ?? targetStudent.street ?? '').trim();
    const caughtPlaceName = String(body.caughtPlaceName ?? targetStudent.caughtPlaceName ?? '').trim();
    // Ko'rilgan choralar (ixtiyoriy) — matnlar ro'yxati
    const choralar = Array.isArray(body.choralar)
      ? [...new Set(body.choralar.map(x => String(x || '').trim()).filter(Boolean))]
      : (Array.isArray(targetStudent.choralar) ? targetStudent.choralar : []);
    // Yangi choralar umumiy ro'yxatga qo'shilsin (barcha inspektorlarga ko'rinishi uchun)
    choralar.forEach(c => { if (!db.measures.includes(c)) db.measures.push(c); });

    if (!firstName || !lastName || !age || !parentName || !parentPhone) {
      return badRequest(res, 'Barcha maydonlar majburiy');
    }
    if (age < 1 || age > 25) return badRequest(res, 'Yosh noto\'g\'ri');
    const VALID_LOCATIONS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];
    if (caughtLocation && !VALID_LOCATIONS.includes(caughtLocation)) {
      return badRequest(res, 'caughtLocation noto\'g\'ri');
    }

    let photos = Array.isArray(targetStudent.photos) ? [...targetStudent.photos] : [];
    if (Array.isArray(body.photos)) {
      try {
        photos = body.photos
          .map(photo => {
            if (typeof photo === 'string' && (photo.startsWith('/uploads/') || /^https?:\/\//i.test(photo))) return photo;
            return saveStudentPhoto(db, photo, studentId);
          })
          .filter(Boolean);
      } catch (error) {
        return badRequest(res, error.message);
      }
    }

    const updated = {
      ...targetStudent,
      firstName,
      lastName,
      age,
      parentName,
      parentPhone,
      photos,
      caughtLocation,
      mahalla,
      street,
      caughtPlaceName,
      choralar,
      updatedAt: Date.now()
    };

    if (isInspectorEditor && !isSchoolEditor) {
      updated.inspectorUpdatedAt = Date.now();
      updated.inspectorId = session.username;
      updated.inspectorName = session.name;
      updated.inspectorDate = tsToDate(updated.inspectorUpdatedAt);
    }

    // Bola birinchi marta ushlanganmi? (takror tahrirda SMS qayta ketmasin)
    const firstCatch = isInspectorEditor && !isSchoolEditor && !targetStudent.inspectorUpdatedAt;

    targetStructure.students = targetStructure.students.map(item => String(item.id) === String(studentId) ? updated : item);
    setSchoolStructure(db, targetSchoolId, targetStructure);
    writeDb(db);
    notifyParentAboutStudent(updated, school);
    if (firstCatch) {
      const msg = buildCaughtMessage({
        name: `${updated.firstName} ${updated.lastName}`.trim(),
        date: updated.inspectorDate,
        location: updated.caughtLocation,
        place: updated.caughtPlaceName
      });
      sendSms(updated.parentPhone, msg); // fire-and-forget (o'zi xatolikni loglaydi)
    }
    sendJson(res, 200, { student: updated, school });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function isMeasureEditor(session) {
  return ['inspektor', 'worker', 'admin', 'region'].includes(session.role);
}

function handleAddMeasure(req, res) {
  parseBody(req).then(body => {
    const text = String(body.text || '').trim();
    if (!text) return badRequest(res, 'Chora matni majburiy');
    const db = readDbNormalized();
    if (!db.measures.includes(text)) {
      db.measures.push(text);
      writeDb(db);
    }
    sendJson(res, 200, { measures: db.measures });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleEditMeasure(req, res) {
  parseBody(req).then(body => {
    const oldText = String(body.oldText || '').trim();
    const newText = String(body.newText || '').trim();
    if (!oldText || !newText) return badRequest(res, 'oldText va newText majburiy');
    const db = readDbNormalized();
    const idx = db.measures.indexOf(oldText);
    if (idx === -1) return notFound(res);
    if (db.measures.includes(newText) && newText !== oldText) {
      db.measures.splice(idx, 1); // yangi nom allaqachon bor — dublikat bo'lmasin
    } else {
      db.measures[idx] = newText;
    }
    writeDb(db);
    sendJson(res, 200, { measures: db.measures });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

// 18 yoshdan katta, maktabda bo'lmagan shaxslarni qayd qilish
function handleCreateAdult(req, res, session) {
  if (!(session.role === 'worker' || session.role === 'inspektor')) return unauthorized(res);
  parseBody(req).then(body => {
    const fullName = String(body.fullName || '').trim();
    const age = Number(body.age);
    const mahalla = String(body.mahalla || '').trim();
    const street = String(body.street || '').trim();
    const caughtLocation = String(body.caughtLocation || '').trim();
    const caughtPlaceName = String(body.caughtPlaceName || '').trim();

    if (!fullName || !age) return badRequest(res, 'Ism-familiya va yosh majburiy');
    if (age < 1 || age > 120) return badRequest(res, 'Yosh noto\'g\'ri');
    const VALID_LOCATIONS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];
    if (caughtLocation && !VALID_LOCATIONS.includes(caughtLocation)) {
      return badRequest(res, 'caughtLocation noto\'g\'ri');
    }

    const id = crypto.randomUUID();
    const db = readDbNormalized();
    let photos;
    try {
      photos = (Array.isArray(body.photos) ? body.photos : [])
        .map(p => savePhotoValue(db, p, `adult-${id}`))
        .filter(Boolean);
    } catch (e) { return badRequest(res, e.message); }

    const ts = Date.now();
    const record = {
      id, fullName, age, mahalla, street, caughtLocation, caughtPlaceName, photos,
      district: session.district,
      districtName: districtNameById(session.district),
      inspectorId: session.username,
      inspectorName: session.name,
      inspectorUpdatedAt: ts,
      inspectorDate: tsToDate(ts)
    };
    db.adults.push(record);
    writeDb(db);
    sendJson(res, 201, { adult: record });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function filterAdultsByScope(adults, session) {
  if (session.role === 'region') return adults;
  if (session.role === 'admin') return adults.filter(a => a.district === session.district);
  if (session.role === 'worker' || session.role === 'inspektor') {
    return adults.filter(a => a.district === session.district && a.inspectorId === session.username);
  }
  return [];
}

function handleSearchStudents(req, res, session) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const query = String(url.searchParams.get('q') || '').trim().toLowerCase();

  const db = readDbNormalized();
  const results = [];

  db.schools.forEach(school => {
    if (session.role !== 'region' && school.district !== session.district) return;
    const structure = getSchoolStructure(db, school.id);
    structure.students.forEach(student => {
      const hay = `${student.firstName || ''} ${student.lastName || ''}`.toLowerCase();
      if (!query || hay.includes(query)) {
        const klass = structure.classes.find(item => item.id === student.classId);
        results.push({
          ...student,
          schoolId: school.id,
          schoolName: school.displayName,
          district: school.district,
          districtName: school.districtName,
          className: klass?.name || student.className || ''
        });
      }
    });
  });

  results.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const limit = query ? 100 : 500;
  sendJson(res, 200, { students: results.slice(0, limit) });
}

function handleCaughtStudents(req, res, session) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const date = String(url.searchParams.get('date') || '').trim();
  const dateFrom = String(url.searchParams.get('dateFrom') || '').trim();
  const dateTo = String(url.searchParams.get('dateTo') || '').trim();
  const districtId = String(url.searchParams.get('districtId') || '').trim();
  const inspectorId = String(url.searchParams.get('inspectorId') || '').trim();

  const db = readDbNormalized();
  const results = [];

  db.schools.forEach(school => {
    if (session.role !== 'region' && school.district !== session.district) return;
    const structure = getSchoolStructure(db, school.id);
    structure.students.forEach(student => {
      // Faqat ushlangan o'quvchilar
      if (!student.inspectorUpdatedAt) return;

      // Filtrlar
      if (date && student.inspectorDate !== date) return;
      if (dateFrom && student.inspectorDate < dateFrom) return;
      if (dateTo && student.inspectorDate > dateTo) return;
      if (districtId && school.district !== districtId) return;
      if (inspectorId && student.inspectorId !== inspectorId) return;

      const klass = structure.classes.find(item => item.id === student.classId);
      results.push({
        ...student,
        schoolId: school.id,
        schoolName: school.displayName,
        district: school.district,
        districtName: school.districtName,
        className: klass?.name || student.className || ''
      });
    });
  });

  results.sort((a, b) => (b.inspectorUpdatedAt || 0) - (a.inspectorUpdatedAt || 0));
  sendJson(res, 200, { students: results });
}

function handleSchoolStats(req, res, session) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const date = url.searchParams.get('date');
  const dateFrom = url.searchParams.get('dateFrom');
  const dateTo = url.searchParams.get('dateTo');
  const db = readDbNormalized();
  const registered = getScopeSchools(db, session).length;
  const caught = collectCaughtStudents(db, session, { date, dateFrom, dateTo });
  sendJson(res, 200, {
    stats: statsFromCaught(caught, registered),
    records: caught
  });
}

function handleSchoolTrend(req, res, session) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const endDate = url.searchParams.get('endDate') || todayStr();
  const days = Number(url.searchParams.get('days') || 14);
  const db = readDbNormalized();
  sendJson(res, 200, { trend: getSchoolTrend(db, session, endDate, days) });
}

function handleCreateGoal(req, res, session) {
  if (!(session.role === 'worker' || session.role === 'inspektor')) return unauthorized(res);

  parseBody(req).then(body => {
    if (!body.mahalla || !body.street || !body.count) {
      return badRequest(res, 'mahalla, street va count majburiy');
    }

    const db = readDb();
    db.goals = db.goals.filter(goal => !(goal.worker === session.username && goal.district === session.district && !goal.completed));
    const goal = {
      id: crypto.randomUUID(),
      district: session.district,
      districtName: districtNameById(session.district),
      worker: session.username,
      workerName: session.name,
      mahalla: String(body.mahalla).trim(),
      street: String(body.street).trim(),
      count: Number(body.count),
      createdAt: Date.now(),
      date: todayStr(),
      completed: false
    };
    db.goals.push(goal);
    writeDb(db);
    sendJson(res, 201, { goal });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleCreateCheck(req, res, session) {
  if (!(session.role === 'worker' || session.role === 'inspektor')) return unauthorized(res);

  parseBody(req).then(body => {
    const mahalla = String(body.mahalla || '').trim();
    const street = String(body.street || '').trim();
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const age = Number(body.age);
    const school = String(body.school || '').trim();
    const schoolClass = String(body.schoolClass || body.class || body.sinf || '').trim();

    if (!mahalla || !street || !firstName || !lastName || !age || !school || !schoolClass) {
      return badRequest(res, 'mahalla, street, firstName, lastName, age, school va schoolClass majburiy');
    }
    if (age < 1 || age > 25) return badRequest(res, 'Yosh noto\'g\'ri');

    const date = body.date || todayStr();
    const checkId = crypto.randomUUID();
    const db = readDb();
    let photos;
    try { photos = persistPhotos(db, body, checkId); } catch(e) { return badRequest(res, e.message); }
    if (!photos.length) return badRequest(res, 'Kamida bitta rasm majburiy');

    const check = {
      id: checkId,
      district: session.district,
      districtName: districtNameById(session.district),
      worker: session.username,
      workerName: session.name,
      mahalla, street, firstName, lastName, age, school, schoolClass,
      photos,
      photo: photos[0] || null,
      date,
      time: Date.now()
    };

    db.checks.push(check);
    writeDb(db);
    sendJson(res, 201, { check });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function handleUpdateCheck(req, res, session, checkId) {
  if (!(session.role === 'worker' || session.role === 'inspektor')) return unauthorized(res);

  parseBody(req).then(body => {
    const db = readDb();
    const index = db.checks.findIndex(item =>
      String(item.id) === String(checkId) &&
      item.worker === session.username &&
      item.district === session.district
    );

    if (index === -1) return notFound(res);

    const existingCheck = db.checks[index];
    const isLegacyCheck = !existingCheck.firstName && !!existingCheck.owner;

    const mahalla = String(body.mahalla || '').trim();
    const street = String(body.street || '').trim();
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const age = Number(body.age);
    const school = String(body.school || '').trim();
    const schoolClass = String(body.schoolClass || body.class || body.sinf || '').trim();

    if (!mahalla || !street || (!isLegacyCheck && (!firstName || !lastName || !age || !school || !schoolClass))) {
      return badRequest(res, 'mahalla, street, firstName, lastName, age, school va schoolClass majburiy');
    }
    if (!isLegacyCheck && (age < 1 || age > 25)) return badRequest(res, 'Yosh noto\'g\'ri');

    let nextPhotos;
    try { nextPhotos = persistPhotos(db, body, existingCheck.id); } catch(e) { return badRequest(res, e.message); }
    cleanupRemovedUploads(existingCheck.photos || (existingCheck.photo ? [existingCheck.photo] : []), nextPhotos);

    const nextOwner = firstName && lastName && age
      ? `${firstName} ${lastName} (${age} yosh)`
      : existingCheck.owner;
    db.checks[index] = {
      ...existingCheck,
      mahalla, street, firstName, lastName, age, school, schoolClass,
      ...(isLegacyCheck ? { owner: nextOwner } : {}),
      photos: nextPhotos,
      photo: nextPhotos[0] || null,
      districtName: districtNameById(session.district),
      time: Date.now()
    };

    writeDb(db);
    sendJson(res, 200, { check: db.checks[index] });
  }).catch(() => badRequest(res, 'Invalid JSON body'));
}

function serverHandler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, service: 'fvv-andijon-backend' });
  }

  if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
    return serveStatic(req, res, url.pathname);
  }

  if (req.method === 'GET' && url.pathname === '/api/districts') {
    return sendJson(res, 200, {
      districts: DISTRICTS,
      accounts: DISTRICTS.map(district => ({
        districtId: district.id,
        districtName: district.name,
        usernames: Object.keys(USERS[district.id] || {})
      }))
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    return handleLogin(req, res);
  }

  if (req.method === 'POST' && url.pathname === '/api/schools/register') {
    return handleSchoolRegister(req, res);
  }

  const session = requireAuth(req, res);
  if (!session) return;

  if (req.method === 'GET' && url.pathname === '/api/measures') {
    const db = readDbNormalized();
    return sendJson(res, 200, { measures: db.measures });
  }

  if (req.method === 'POST' && url.pathname === '/api/measures') {
    if (!isMeasureEditor(session)) return unauthorized(res);
    return handleAddMeasure(req, res);
  }

  if (req.method === 'PUT' && url.pathname === '/api/measures') {
    if (!isMeasureEditor(session)) return unauthorized(res);
    return handleEditMeasure(req, res);
  }

  if (req.method === 'GET' && url.pathname === '/api/sms/status') {
    return sendJson(res, 200, { enabled: isSmsEnabled() });
  }

  if (req.method === 'POST' && url.pathname === '/api/sms/test') {
    if (!(session.role === 'admin' || session.role === 'region')) return unauthorized(res);
    return parseBody(req).then(async body => {
      const phone = String(body.phone || '').trim();
      const message = String(body.message || 'FVV Andijon: test xabari.').trim();
      if (!phone) return badRequest(res, 'phone majburiy');
      const result = await sendSms(phone, message);
      sendJson(res, 200, result);
    }).catch(() => badRequest(res, 'Invalid JSON body'));
  }

  if (req.method === 'POST' && url.pathname === '/api/adults') {
    return handleCreateAdult(req, res, session);
  }

  if (req.method === 'GET' && url.pathname === '/api/adults') {
    const db = readDbNormalized();
    const date = url.searchParams.get('date');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');
    const list = filterAdultsByScope(db.adults, session).filter(a => {
      if (date && a.inspectorDate !== date) return false;
      if (dateFrom && a.inspectorDate < dateFrom) return false;
      if (dateTo && a.inspectorDate > dateTo) return false;
      return true;
    }).sort((x, y) => (y.inspectorUpdatedAt || 0) - (x.inspectorUpdatedAt || 0));
    return sendJson(res, 200, { adults: list });
  }

  if (req.method === 'GET' && url.pathname === '/api/schools') {
    const db = readDbNormalized();
    const schools = session.role === 'region'
      ? db.schools
      : filterSchoolsByDistrict(db, session.district);
    return sendJson(res, 200, {
      schools: schools.map(school => ({
        id: school.id,
        district: school.district,
        districtName: school.districtName,
        type: school.type,
        displayName: school.displayName,
        schoolNumber: school.schoolNumber,
        schoolName: school.schoolName,
        createdAt: school.createdAt
      }))
    });
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/schools/') && url.pathname.endsWith('/structure')) {
    const schoolId = url.pathname.split('/')[3];
    return handleGetSchoolStructure(req, res, session, schoolId);
  }

  if (req.method === 'PUT' && url.pathname === '/api/school/structure') {
    return handleUpdateSchoolStructure(req, res, session);
  }

  if (req.method === 'GET' && url.pathname === '/api/school/students/search') {
    return handleSearchStudents(req, res, session);
  }



  if (req.method === 'GET' && url.pathname === '/api/school/stats') {
    return handleSchoolStats(req, res, session);
  }

  if (req.method === 'GET' && url.pathname === '/api/school/trend') {
    return handleSchoolTrend(req, res, session);
  }

  if (req.method === 'PUT' && url.pathname.startsWith('/api/school/students/')) {
    const studentId = url.pathname.split('/').pop();
    return handleUpdateStudent(req, res, session, studentId);
  }

  if (req.method === 'GET' && url.pathname === '/api/auth/me') {
    return sendJson(res, 200, { user: session });
  }

  if (req.method === 'GET' && url.pathname === '/api/goals/current') {
    const db = readDb();
    const goals = filterGoalsByScope(db.goals, session).filter(goal => !goal.completed);
    return sendJson(res, 200, { goals });
  }

  if (req.method === 'POST' && url.pathname === '/api/goals') {
    return handleCreateGoal(req, res, session);
  }

  if (req.method === 'GET' && url.pathname === '/api/checks') {
    const db = readDb();
    const date = url.searchParams.get('date');
    const checks = filterChecksByScope(db.checks, session, date);
    return sendJson(res, 200, { checks, stats: calcStats(checks) });
  }

  if (req.method === 'POST' && url.pathname === '/api/checks') {
    return handleCreateCheck(req, res, session);
  }

  if (req.method === 'PUT' && url.pathname.startsWith('/api/checks/')) {
    const checkId = url.pathname.split('/').pop();
    return handleUpdateCheck(req, res, session, checkId);
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/summary') {
    const db = readDb();
    const date = url.searchParams.get('date') || todayStr();
    const checks = filterChecksByScope(db.checks, session, date);
    return sendJson(res, 200, { date, stats: calcStats(checks), checks });
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/trend') {
    const db = readDb();
    const endDate = url.searchParams.get('endDate') || todayStr();
    const days = Number(url.searchParams.get('days') || 7);
    const checks = filterChecksByScope(db.checks, session);
    return sendJson(res, 200, { trend: getTrend(checks, endDate, days) });
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/workers') {
    const db = readDb();
    const date = url.searchParams.get('date') || todayStr();
    const checks = filterChecksByScope(db.checks, session, date);

    if (session.role === 'region') {
      return sendJson(res, 200, { mode: 'districts', items: getDistrictOverview(checks, date) });
    }

    const items = Object.values(USERS[session.district] || {})
      .filter(user => user.role === 'worker' || user.role === 'inspektor')
      .map(user => {
        const workerChecks = checks.filter(check => check.worker === user.username);
        return {
          worker: user.username,
          workerName: user.name,
          ...calcStats(workerChecks)
        };
      });

    return sendJson(res, 200, { mode: 'workers', items });
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/compare') {
    const db = readDb();
    const checks = filterChecksByScope(db.checks, session);

    if (session.role === 'region') {
      const date = url.searchParams.get('date') || todayStr();
      return sendJson(res, 200, {
        mode: 'districts',
        date,
        items: getDistrictOverview(checks, date)
      });
    }

    const date1 = url.searchParams.get('date1');
    const date2 = url.searchParams.get('date2');
    if (!date1 || !date2) return badRequest(res, 'date1 va date2 majburiy');

    const checks1 = checks.filter(item => item.date === date1);
    const checks2 = checks.filter(item => item.date === date2);
    return sendJson(res, 200, {
      date1,
      date2,
      stats1: calcStats(checks1),
      stats2: calcStats(checks2)
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/admin/caught-students') {
    const db = readDbNormalized();
    const date = url.searchParams.get('date');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');
    const districtId = url.searchParams.get('districtId');
    const inspectorId = url.searchParams.get('inspectorId');
    const caught = collectCaughtStudents(db, session, { date, dateFrom, dateTo, districtId, inspectorId });
    return sendJson(res, 200, { students: caught });
  }

  notFound(res);
}

ensureDataFile();
function startServer(port = DEFAULT_PORT, attempt = 0) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(serverHandler);

    server.on('error', error => {
      if (error.code === 'EADDRINUSE' && attempt < MAX_PORT_ATTEMPTS) {
        const nextPort = port + 1;
        console.warn(`Port ${port} band. Backend ${nextPort} portga o'tmoqda...`);
        startServer(nextPort, attempt + 1).then(resolve).catch(reject);
        return;
      }
      reject(error);
    });

    server.listen(port, HOST, () => {
      startTelegramBot();
      server.on('close', stopTelegramBot);
      resolve({ server, port, host: HOST });
    });
  });
}

module.exports = {
  startServer
};

if (require.main === module) {
  startServer()
    .then(({ port, host }) => {
      console.log(`FVV backend running on http://${host}:${port}`);
    })
    .catch(error => {
      throw error;
    });
}
