import { useEffect, useRef, useState } from 'react';
import { useApp, getUserFromMerged } from '../AppContext.jsx';
import { USERS, districtNameById } from '../constants.js';
import { todayStr, load, save, fileToCompressedBase64, getCheckPhotos } from '../utils.js';
import { apiFetch, getToken } from '../api.js';

// Inspektor (worker) mantig'i — barcha bo'limlar shu hookdan foydalanadi.
export function useWorker() {
  const app = useApp();
  const { session, hasToken, checks, getStoredChecksByScope, syncRemoteState } = app;
  const { user, district, scope } = session;

  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [viewMode, setViewMode] = useState('all'); // 'date' | 'all'

  // Forma
  const [editingCheckId, setEditingCheckId] = useState(null);
  const [mahalla, setMahalla] = useState('');
  const [street, setStreet] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [school, setSchool] = useState('');
  const [schoolClass, setSchoolClass] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  const [, setTick] = useState(0);
  const bump = () => setTick(t => t + 1);

  const workerInfo = getUserFromMerged(district, user);
  const workerName = workerInfo ? workerInfo.name : user;

  const getAllWorkerChecks = () => {
    const src = hasToken ? checks : getStoredChecksByScope(district, scope);
    return src.filter(i => i.worker === user && i.district === district).sort((a, b) => (b.time || 0) - (a.time || 0));
  };
  const getWorkerChecks = (date) => getAllWorkerChecks().filter(i => i.date === date);
  const getLatestDate = () => {
    const dates = getAllWorkerChecks().map(i => i.date).filter(Boolean).sort();
    return dates.length ? dates[dates.length - 1] : todayStr();
  };

  useEffect(() => {
    if (hasToken) { syncRemoteState().catch(() => { /* ignore */ }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initRef = useRef(false);
  const allForInit = getAllWorkerChecks();
  useEffect(() => {
    if (!initRef.current && allForInit.length) {
      initRef.current = true;
      setSelectedDate(getLatestDate());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allForInit.length]);

  function resetForm() {
    setEditingCheckId(null);
    setMahalla(''); setStreet('');
    setFirstName(''); setLastName('');
    setAge(''); setSchool(''); setSchoolClass('');
    setPendingPhotos([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startEdit(check) {
    const ownerMatch = String(check.owner || '').trim().match(/^(.*?)\s*\((\d+)\s*yosh\)$/i);
    const legacyName = ownerMatch ? ownerMatch[1].trim().split(/\s+/) : [];
    const legacyFirstName = legacyName.length > 1 ? legacyName.slice(1).join(' ') : (legacyName[0] || '');
    const legacyLastName = legacyName.length > 1 ? legacyName[0] : '';
    setEditingCheckId(check.id);
    setMahalla(check.mahalla || '');
    setStreet(check.street || '');
    setFirstName(check.firstName || legacyFirstName);
    setLastName(check.lastName || legacyLastName);
    setAge(check.age ? String(check.age) : (ownerMatch ? ownerMatch[2] : ''));
    setSchool(check.school || '');
    setSchoolClass(check.schoolClass || check.class || check.sinf || '');
    setPendingPhotos([...getCheckPhotos(check)]);
    setSelectedDate(check.date || selectedDate);
  }

  async function previewPhoto(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const errors = [];
    const fresh = [];
    for (const f of files) {
      try { fresh.push(await fileToCompressedBase64(f)); }
      catch (ex) { errors.push(f.name + ': ' + (ex.message || 'xatolik')); }
    }
    if (fresh.length) setPendingPhotos(prev => [...prev, ...fresh]);
    e.target.value = '';
    if (errors.length) alert('Quyidagi rasmlar yuklanmadi:\n' + errors.join('\n'));
  }
  function removePhoto(index = null) {
    if (typeof index === 'number') setPendingPhotos(prev => prev.filter((_, i) => i !== index));
    else setPendingPhotos([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function addCheck() {
    if (saving) return false;
    const isEditing = editingCheckId !== null;
    const editingCheck = isEditing ? getAllWorkerChecks().find(i => String(i.id) === String(editingCheckId)) : null;

    const m = mahalla.trim(), s = street.trim();
    const fn = firstName.trim(), ln = lastName.trim();
    const ag = parseInt(age, 10);
    const sch = school.trim(), cls = schoolClass.trim();
    const isLegacy = isEditing && editingCheck && !editingCheck.firstName && editingCheck.owner;

    if (!m) { alert("Mahallani kiriting!"); return; }
    if (!s) { alert("Ko'chani kiriting!"); return; }
    if (!fn) { alert("Ismni kiriting!"); return; }
    if (!ln) { alert("Familiyani kiriting!"); return; }
    if (!isLegacy && (!ag || ag < 1 || ag > 25)) { alert("Yoshni to'g'ri kiriting!"); return; }
    if (!isLegacy && !sch) { alert("Maktabni kiriting!"); return; }
    if (!isLegacy && !cls) { alert("Sinfni kiriting!"); return; }
    if (!isEditing && !pendingPhotos.length) { alert("Kamida bitta rasm yuklang!"); return; }

    const today = todayStr();
    const entryDate = isEditing ? (editingCheck?.date || today) : today;

    const payload = {
      id: isEditing ? editingCheckId : Date.now(),
      mahalla: m, street: s,
      firstName: fn, lastName: ln, age: ag,
      school: sch, schoolClass: cls,
      photos: [...pendingPhotos],
      photo: pendingPhotos[0] || null,
      worker: user, workerName, district, districtName: districtNameById(district),
      time: Date.now(), date: entryDate
    };

    setSaving(true);
    try {
      if (getToken()) {
        if (isEditing) await apiFetch(`/api/checks/${editingCheckId}`, { method: 'PUT', body: JSON.stringify(payload) });
        else await apiFetch('/api/checks', { method: 'POST', body: JSON.stringify(payload) });
        await syncRemoteState();
      } else {
        const key = 'checks_all';
        const all = load(key, []);
        if (isEditing) {
          const gi = all.findIndex(i => String(i.id) === String(editingCheckId));
          if (gi === -1) all.push(payload); else all[gi] = { ...all[gi], ...payload };
        } else all.push(payload);
        try { save(key, all); } catch { alert('Xatolik: brauzer xotirasi yetmadi.'); return false; }
        bump();
      }

      resetForm();
      if (!isEditing) { setSelectedDate(today); setViewMode('date'); }
      return true;
    } catch (e) {
      alert(e.message || 'Qaydni saqlashda xatolik yuz berdi.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  return {
    user, district, workerName,
    selectedDate, setSelectedDate, viewMode, setViewMode,
    getAllWorkerChecks, getWorkerChecks, getLatestDate,
    // form
    editingCheckId,
    mahalla, setMahalla, street, setStreet,
    firstName, setFirstName, lastName, setLastName,
    age, setAge, school, setSchool, schoolClass, setSchoolClass,
    pendingPhotos, fileInputRef, previewPhoto, removePhoto, saving,
    resetForm, startEdit, addCheck,
    openPhotoModal: app.openPhotoModal
  };
}
