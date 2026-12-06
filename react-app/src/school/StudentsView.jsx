import { useState } from 'react';
import { Button, Card, Field } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import { normalizePhone } from '../utils.js';

const EMPTY = { fullName: '', age: '', parentName: '', parentPhone: '' };

export default function StudentsView({ school, klass }) {
  const { openPhotoModal } = useApp();
  const [form, setForm] = useState({ ...EMPTY });
  const [editingId, setEditingId] = useState(null);
  const [photos, setPhotos] = useState([]);

  const students = (school.structure.students || []).filter(s => s.classId === klass.id);

  function reset() {
    setForm({ ...EMPTY });
    setEditingId(null);
    setPhotos([]);
  }

  function startEdit(s) {
    setEditingId(s.id);
    setForm({
      fullName: `${s.firstName || ''} ${s.lastName || ''}`.trim(),
      age: String(s.age || ''),
      parentName: s.parentName || '',
      parentPhone: s.parentPhone || ''
    });
    setPhotos(Array.isArray(s.photos) ? [...s.photos] : []);
  }

  async function handlePhoto(e) {
    const files = Array.from(e.target.files || []);
    const fresh = [];
    for (const f of files) {
      try {
        const { fileToCompressedBase64 } = await import('../utils.js');
        fresh.push(await fileToCompressedBase64(f));
      } catch {}
    }
    if (fresh.length) setPhotos(prev => [...prev, ...fresh]);
    e.target.value = '';
  }

  function removePhoto(index) {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  }

  async function save() {
    const fullName = form.fullName.trim();
    const parts = fullName.split(' ');
    const fn = parts[0] || '';
    const ln = parts.slice(1).join(' ') || '';
    const ag = parseInt(form.age, 10);
    const pn = form.parentName.trim();
    let pp = form.parentPhone.trim();
    if (!fullName || !ag || !pn || !pp) { alert('Barcha maydonlarni to\'ldiring!'); return; }
    if (ag < 1 || ag > 25) { alert('Yosh noto\'g\'ri!'); return; }
    pp = normalizePhone(pp);

    const data = {
      firstName: fn, lastName: ln, age: ag, parentName: pn, parentPhone: pp,
      photos
    };

    if (editingId) {
      await school.updateStudent(editingId, data);
    } else {
      await school.addStudent(klass.id, data);
    }
    reset();
  }

  const photoUrls = photos.map(p => {
    if (typeof p === 'string' && (p.startsWith('/uploads/') || /^https?:\/\//i.test(p))) return p;
    return p;
  });

  return (
    <>
      <Card title={`${klass.name} — O'quvchilar`} icon="fa-solid fa-user-graduate"
        count={students.length}>
        <div className="form-grid">
          <Field label="Ism familiya">
            <input className="input" value={form.fullName}
              placeholder="Ism va familiya"
              onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} />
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

        <div className="mt-16">
          <Field label="Rasmlar (ixtiyoriy)">
            <label className="btn btn-ghost" style={{ width: 'fit-content' }}>
              <i className="fa-solid fa-camera" />
              {photos.length ? `${photos.length} ta rasm tanlandi` : 'Rasm tanlang'}
              <input type="file" accept="image/*" multiple onChange={handlePhoto} style={{ display: 'none' }} />
            </label>
          </Field>
          {photoUrls.length > 0 && (
            <div className="detail-photos" style={{ marginTop: 12 }}>
              {photoUrls.map((src, i) => (
                <div key={i} style={{ position: 'relative' }}>
                  <img src={src} alt="" onClick={() => openPhotoModal(photoUrls, i)} />
                  <button type="button" className="drawer-close"
                    style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, fontSize: 12 }}
                    onClick={() => removePhoto(i)}>
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="row mt-16">
          <Button icon="fa-solid fa-floppy-disk" onClick={save}>
            {editingId ? 'Saqlash' : "Qo'shish"}
          </Button>
          {editingId && <Button variant="ghost" onClick={reset}>Bekor</Button>}
        </div>
      </Card>

      <div className="tile-grid mt-20">
        {students.map(s => {
          const sPhotos = Array.isArray(s.photos) ? s.photos : [];
          return (
            <button key={s.id} type="button" className="tile-card tile-card-sm" onClick={() => startEdit(s)}>
              {sPhotos.length > 0 && (
                <img src={sPhotos[0]} alt="" style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }} />
              )}
              <span className="tile-card-title">{s.firstName} {s.lastName}</span>
              <span className="tile-card-sub">{s.age} yosh</span>
              <span className="tile-card-sub">{s.parentName} · {s.parentPhone}</span>
            </button>
          );
        })}
        {!students.length && (
          <div className="tile-empty">Hali o'quvchi yo'q. Yuqoridan qo'shing.</div>
        )}
      </div>
    </>
  );
}
