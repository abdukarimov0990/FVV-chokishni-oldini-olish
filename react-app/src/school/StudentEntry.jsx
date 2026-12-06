import { useState } from 'react';
import { Card, Field, PageHeader } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import { normalizePhone } from '../utils.js';

const EMPTY = { fullName: '', age: '', parentName: '', parentPhone: '', className: '', subsection: '' };

export default function StudentEntry({ school }) {
  const { openPhotoModal } = useApp();
  const [form, setForm] = useState({ ...EMPTY });
  const [photos, setPhotos] = useState([]);

  function reset() {
    setForm({ ...EMPTY });
    setPhotos([]);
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
    const cn = form.className.trim();
    const sub = form.subsection.trim();

    if (!fullName || !ag || !pn || !pp || !cn) { alert('Barcha maydonlarni to\'ldiring!'); return; }
    if (ag < 1 || ag > 25) { alert('Yosh noto\'g\'ri!'); return; }
    pp = normalizePhone(pp);

    // Sinfni topish yoki yaratish
    let targetClass = (school.structure.classes || []).find(c => c.name === cn && c.subsection === sub);
    if (!targetClass) {
      const grade = parseInt(cn.replace(/\D/g, '')) || 1;
      targetClass = await school.addClass(String(grade), sub || 'A');
    }

    const data = {
      firstName: fn, lastName: ln, age: ag, parentName: pn, parentPhone: pp,
      photos
    };

    await school.addStudent(targetClass.id, data);
    reset();
    alert('O\'quvchi qo\'shildi!');
  }

  const photoUrls = photos.map(p => {
    if (typeof p === 'string' && (p.startsWith('/uploads/') || /^https?:\/\//i.test(p))) return p;
    return p;
  });

  return (
    <>
      <PageHeader
        title="O'quvchi ma'lumotini kiritish"
        subtitle="Yangi o'quvchi qo'shish"
      />

      <Card title="Ma'lumotlar" icon="fa-solid fa-user-graduate">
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
          <Field label="Sinf">
            <input className="input" value={form.className}
              placeholder="Masalan: 5-A"
              onChange={e => setForm(f => ({ ...f, className: e.target.value }))} />
          </Field>
          <Field label="Guruh (ixtiyoriy)">
            <input className="input" value={form.subsection}
              placeholder="Masalan: A"
              onChange={e => setForm(f => ({ ...f, subsection: e.target.value }))} />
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
          <button className="btn btn-primary" onClick={save}>
            <i className="fa-solid fa-floppy-disk" /> Qo'shish
          </button>
          <button className="btn btn-ghost" onClick={reset}>Tozalash</button>
        </div>
      </Card>
    </>
  );
}
