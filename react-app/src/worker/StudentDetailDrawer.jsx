import { useEffect, useRef, useState } from 'react';
import { Button, Drawer, Field } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import { previewPhotos } from './useSchoolBrowse.js';
import { normalizePhone } from '../utils.js';
import { apiFetch } from '../api.js';

export default function StudentDetailDrawer({ student, open, onClose, onSave, browse }) {
  const { openPhotoModal } = useApp();
  const [form, setForm] = useState({});
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  // Inspektor eski (maktab) rasmlarni bir marta almashtirdimi?
  const [replacedOldPhotos, setReplacedOldPhotos] = useState(false);
  // Choralar (barcha inspektorlar uchun umumiy ro'yxat + tanlanganlar)
  const [measures, setMeasures] = useState([]);
  const [chora, setChora] = useState([]);
  const [showChora, setShowChora] = useState(false);
  const [newMeasure, setNewMeasure] = useState('');
  const [editIdx, setEditIdx] = useState(-1);
  const [editText, setEditText] = useState('');
  const fileRef = useRef(null);
  const LOCATIONS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];

  useEffect(() => {
    if (!student) return;
    setForm({
      firstName: student.firstName || '',
      lastName: student.lastName || '',
      age: String(student.age || ''),
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      caughtLocation: student.caughtLocation || '',
      mahalla: student.mahalla || '',
      street: student.street || '',
      caughtPlaceName: student.caughtPlaceName || ''
    });
    setPhotos(Array.isArray(student.photos) ? [...student.photos] : []);
    setReplacedOldPhotos(false);
    setChora(Array.isArray(student.choralar) ? [...student.choralar] : []);
    setEditIdx(-1);
    setNewMeasure('');
  }, [student]);

  // Umumiy choralar ro'yxatini yuklash
  useEffect(() => {
    if (!open) return;
    apiFetch('/api/measures').then(r => setMeasures(r.measures || [])).catch(() => {});
  }, [open]);

  if (!open || !student) return null;

  async function handlePhotos(e) {
    const fresh = await previewPhotos(e.target.files);
    e.target.value = '';
    if (!fresh.length) return;
    // Birinchi yuklashda eski (maktab) rasmlar o'rniga yangi tanlangan(lar)
    // qo'yiladi. Keyingi yuklashlar esa qo'shiladi — shu tufayli 3-4 ta rasm
    // tanlansa hammasi qoladi, bir-birini o'chirmaydi.
    setPhotos(prev => (replacedOldPhotos ? [...prev, ...fresh] : fresh));
    setReplacedOldPhotos(true);
  }

  function removePhoto(i) {
    setPhotos(prev => prev.filter((_, idx) => idx !== i));
    setReplacedOldPhotos(true);
  }

  function toggleChora(text) {
    setChora(prev => prev.includes(text) ? prev.filter(x => x !== text) : [...prev, text]);
  }

  async function addMeasure() {
    const t = newMeasure.trim();
    if (!t) return;
    try {
      const r = await apiFetch('/api/measures', { method: 'POST', body: JSON.stringify({ text: t }) });
      setMeasures(r.measures || []);
      setChora(prev => prev.includes(t) ? prev : [...prev, t]); // yangi chora avtomatik tanlansin
      setNewMeasure('');
    } catch (e) { alert(e.message || 'Xatolik'); }
  }

  async function saveEditMeasure(oldText) {
    const t = editText.trim();
    if (!t || t === oldText) { setEditIdx(-1); return; }
    try {
      const r = await apiFetch('/api/measures', { method: 'PUT', body: JSON.stringify({ oldText, newText: t }) });
      setMeasures(r.measures || []);
      setChora(prev => prev.map(x => x === oldText ? t : x));
      setEditIdx(-1);
    } catch (e) { alert(e.message || 'Xatolik'); }
  }

  async function save() {
    const fn = form.firstName.trim();
    const ln = form.lastName.trim();
    const ag = parseInt(form.age, 10);
    const pn = form.parentName.trim();
    let pp = form.parentPhone.trim();
    const cl = form.caughtLocation.trim();
    if (!fn || !ln || !ag || !pn || !pp) { alert('Barcha maydonlarni to\'ldiring!'); return; }
    pp = normalizePhone(pp);

    setSaving(true);
    try {
      await onSave(student.id, {
        firstName: fn, lastName: ln, age: ag,
        parentName: pn, parentPhone: pp,
        photos,
        caughtLocation: cl || null,
        mahalla: (form.mahalla || '').trim(),
        street: (form.street || '').trim(),
        caughtPlaceName: (form.caughtPlaceName || '').trim(),
        choralar: chora
      });
      onClose();
    } catch (e) {
      alert(e.message || 'Xatolik');
    } finally {
      setSaving(false);
    }
  }

  const photoUrls = photos.map(p => {
    if (p.startsWith('/uploads/') || /^https?:\/\//i.test(p)) {
      return p.startsWith('/') ? p : p;
    }
    return p;
  });

  return (
    <Drawer open={open} onClose={onClose} title={`${student.firstName} ${student.lastName}`}>
      <div className="detail-grid">
        <div className="detail-cell"><span className="k">Maktab</span><span className="v">{student.schoolName || '—'}</span></div>
        <div className="detail-cell"><span className="k">Sinf</span><span className="v">{student.className || '—'}</span></div>
        <div className="detail-cell"><span className="k">Guruh</span><span className="v">{student.subsection || '—'}</span></div>
        {student.caughtLocation && (
          <div className="detail-cell"><span className="k">Qayerda ushlangan</span><span className="v">{student.caughtLocation}</span></div>
        )}
      </div>

      <div className="form-grid mt-20">
        <Field label="Ism">
          <input className="input" value={form.firstName}
            onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} />
        </Field>
        <Field label="Familiya">
          <input className="input" value={form.lastName}
            onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} />
        </Field>
        <Field label="Yoshi">
          <input className="input" type="number" min="1" max="25" value={form.age}
            onChange={e => setForm(f => ({ ...f, age: e.target.value }))} />
        </Field>
        <Field label="Ota-ona ismi">
          <input className="input" value={form.parentName}
            onChange={e => setForm(f => ({ ...f, parentName: e.target.value }))} />
        </Field>
        <Field label="Ota-ona telefoni">
          <input className="input" value={form.parentPhone}
            placeholder="+998 XX XXX XX XX"
            onFocus={e => { if (!e.target.value.trim()) setForm(f => ({ ...f, parentPhone: '+998' })); }}
            onChange={e => {
              let v = e.target.value;
              if (!v.startsWith('+998')) v = '+998' + v.replace(/[^\d]/g, '');
              setForm(f => ({ ...f, parentPhone: v }));
            }} />
        </Field>
      </div>

      <div className="form-grid mt-20">
        <Field label="Mahalla">
          <input className="input" value={form.mahalla}
            placeholder="Mahalla nomi"
            onChange={e => setForm(f => ({ ...f, mahalla: e.target.value }))} />
        </Field>
        <Field label="Ko'cha">
          <input className="input" value={form.street}
            placeholder="Ko'cha nomi"
            onChange={e => setForm(f => ({ ...f, street: e.target.value }))} />
        </Field>
      </div>

      <div className="form-grid mt-20">
        <Field label="Qayerda ushlangan">
          <select
            className="input"
            value={form.caughtLocation}
            onChange={e => setForm(f => ({ ...f, caughtLocation: e.target.value }))}
          >
            <option value="">Tanlang</option>
            {LOCATIONS.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </Field>
        <Field label="Suv havzasi nomi (ixtiyoriy)">
          <input className="input" value={form.caughtPlaceName}
            placeholder="masalan: Qoradaryo"
            onChange={e => setForm(f => ({ ...f, caughtPlaceName: e.target.value }))} />
        </Field>
      </div>

      <div className="mt-20">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="section-title" style={{ margin: 0 }}>Chora</div>
          <Button variant="ghost" size="sm"
            icon={showChora ? 'fa-solid fa-chevron-up' : 'fa-solid fa-list-check'}
            onClick={() => setShowChora(s => !s)}>
            {chora.length ? `${chora.length} ta tanlangan` : 'Chora tanlash'}
          </Button>
        </div>

        {showChora && (
          <div style={{ marginTop: 10 }}>
            {measures.map((m, i) => (
              <div key={m + i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                {editIdx === i ? (
                  <>
                    <input className="input" value={editText} onChange={e => setEditText(e.target.value)} style={{ flex: 1 }} />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => saveEditMeasure(m)}>Saqlash</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditIdx(-1)}>Bekor</button>
                  </>
                ) : (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, cursor: 'pointer' }}>
                      <input type="checkbox" checked={chora.includes(m)} onChange={() => toggleChora(m)} />
                      <span>{m}</span>
                    </label>
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Tahrirlash"
                      onClick={() => { setEditIdx(i); setEditText(m); }}>
                      <i className="fa-solid fa-pen" />
                    </button>
                  </>
                )}
              </div>
            ))}
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <input className="input" value={newMeasure} placeholder="Yangi chora qo'shish..."
                onChange={e => setNewMeasure(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMeasure(); } }}
                style={{ flex: 1 }} />
              <Button variant="ghost" size="sm" icon="fa-solid fa-plus" onClick={addMeasure}>Qo'shish</Button>
            </div>
          </div>
        )}

        {!showChora && chora.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {chora.map((c, i) => <span key={i} className="badge">{c}</span>)}
          </div>
        )}
      </div>

      <div className="mt-20">
        <div className="section-title">Rasmlar</div>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
          onChange={handlePhotos} />
        <Button variant="ghost" icon="fa-solid fa-camera" onClick={() => fileRef.current?.click()}>
          Rasm yuklash
        </Button>
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
          Rasm yuklaganda eski rasm(lar) o'rniga qo'yiladi. Bir nechta rasmni birdan tanlash mumkin.
        </div>
        {photoUrls.length > 0 && (
          <div className="detail-photos">
            {photoUrls.map((src, i) => (
              <div key={i} style={{ position: 'relative', display: 'inline-block' }}>
                <img src={src} alt="" onClick={() => openPhotoModal(photoUrls, i)} />
                <button
                  type="button"
                  aria-label="Rasmni o'chirish"
                  onClick={(e) => { e.stopPropagation(); removePhoto(i); }}
                  style={{
                    position: 'absolute', top: 4, right: 4, width: 22, height: 22,
                    borderRadius: '50%', border: 'none', cursor: 'pointer', lineHeight: 1,
                    background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 13
                  }}
                >×</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="row mt-20">
        <Button icon="fa-solid fa-floppy-disk" onClick={save} disabled={saving}>
          {saving ? 'Saqlanmoqda...' : 'Qayd qilish'}
        </Button>
        <Button variant="ghost" onClick={onClose}>Yopish</Button>
      </div>
    </Drawer>
  );
}
