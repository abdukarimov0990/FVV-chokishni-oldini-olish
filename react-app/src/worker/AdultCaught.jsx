import { useEffect, useRef, useState } from 'react';
import { Button, Card, PageHeader, Field } from '../ui/index.jsx';
import { apiFetch } from '../api.js';
import { previewPhotos } from './useSchoolBrowse.js';
import { useApp } from '../AppContext.jsx';

const LOCATIONS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];
const EMPTY = { mahalla: '', fullName: '', age: '', street: '', caughtLocation: '', caughtPlaceName: '' };

// 18 yoshdan katta, maktabda bo'lmagan shaxslarni qayd qilish sahifasi.
export default function AdultCaught({ onBack }) {
  const { openPhotoModal } = useApp();
  const [form, setForm] = useState(EMPTY);
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef(null);

  async function loadList() {
    setLoading(true);
    try { const r = await apiFetch('/api/adults'); setList(r.adults || []); }
    catch { setList([]); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadList(); }, []);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function handlePhotos(e) {
    const fresh = await previewPhotos(e.target.files);
    e.target.value = '';
    setPhotos(prev => [...prev, ...fresh]);
  }
  function removePhoto(i) { setPhotos(prev => prev.filter((_, idx) => idx !== i)); }

  async function submit() {
    const fullName = form.fullName.trim();
    const age = parseInt(form.age, 10);
    const mahalla = form.mahalla.trim();
    const caughtLocation = form.caughtLocation.trim();
    if (!fullName || !age || !mahalla || !caughtLocation) {
      alert('Ism-familiya, yosh, mahalla va qayerda ushlangani majburiy!');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/adults', {
        method: 'POST',
        body: JSON.stringify({
          fullName, age, mahalla,
          street: form.street.trim(),
          caughtLocation,
          caughtPlaceName: form.caughtPlaceName.trim(),
          photos
        })
      });
      setForm(EMPTY);
      setPhotos([]);
      await loadList();
      alert('Qayd qilindi!');
    } catch (e) { alert(e.message || 'Xatolik'); }
    finally { setSaving(false); }
  }

  return (
    <>
      <PageHeader
        title="18 yoshdan baland"
        subtitle="Maktabda bo'lmagan shaxslarni qayd qilish"
        actions={<button className="btn btn-ghost" onClick={onBack}><i className="fa-solid fa-arrow-left" /> Orqaga</button>}
      />

      <Card icon="fa-solid fa-person" title="Yangi qayd">
        <div className="form-grid">
          <Field label="Ism familiya">
            <input className="input" value={form.fullName} placeholder="Ism Familiya"
              onChange={e => set('fullName', e.target.value)} />
          </Field>
          <Field label="Yoshi">
            <input className="input" type="number" min="1" max="120" value={form.age}
              onChange={e => set('age', e.target.value)} />
          </Field>
          <Field label="Mahalla">
            <input className="input" value={form.mahalla} placeholder="Qaysi mahalladan"
              onChange={e => set('mahalla', e.target.value)} />
          </Field>
          <Field label="Ko'cha (ixtiyoriy)">
            <input className="input" value={form.street}
              onChange={e => set('street', e.target.value)} />
          </Field>
        </div>

        <div className="form-grid mt-16">
          <Field label="Qayerda ushlangan">
            <select className="input" value={form.caughtLocation} onChange={e => set('caughtLocation', e.target.value)}>
              <option value="">Tanlang</option>
              {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Suv havzasi nomi (ixtiyoriy)">
            <input className="input" value={form.caughtPlaceName} placeholder="masalan: Qoradaryo"
              onChange={e => set('caughtPlaceName', e.target.value)} />
          </Field>
        </div>

        <div className="mt-16">
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotos} />
          <Button variant="ghost" icon="fa-solid fa-camera" onClick={() => fileRef.current?.click()}>Rasm yuklash</Button>
          {photos.length > 0 && (
            <div className="detail-photos">
              {photos.map((src, i) => (
                <div key={i} style={{ position: 'relative', display: 'inline-block' }}>
                  <img src={src} alt="" onClick={() => openPhotoModal(photos, i)} />
                  <button type="button" aria-label="O'chirish"
                    onClick={(e) => { e.stopPropagation(); removePhoto(i); }}
                    style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: '50%', border: 'none', cursor: 'pointer', background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 13, lineHeight: 1 }}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="row mt-20">
          <Button icon="fa-solid fa-floppy-disk" onClick={submit} disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Qayd qilish'}
          </Button>
        </div>
      </Card>

      <Card icon="fa-solid fa-list-check" title="18+ qaydlar" count={`${list.length} ta`}>
        {loading ? (
          <div className="empty">Yuklanmoqda...</div>
        ) : list.length === 0 ? (
          <div className="empty">Hali qayd yo'q</div>
        ) : (
          <div className="tile-grid mt-16">
            {list.map(a => {
              const ph = Array.isArray(a.photos) ? a.photos : [];
              return (
                <div key={a.id} className="tile-card">
                  {ph.length > 0 && (
                    <img src={ph[0]} alt="" style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }}
                      onClick={() => openPhotoModal(ph, 0)} />
                  )}
                  <span className="tile-card-title">{a.fullName}</span>
                  <span className="tile-card-sub">{a.age} yosh</span>
                  <span className="tile-card-sub">{a.mahalla}{a.street ? ' · ' + a.street : ''}</span>
                  {(a.caughtLocation || a.caughtPlaceName) && (
                    <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                      <i className="fa-solid fa-location-dot" /> {[a.caughtLocation, a.caughtPlaceName].filter(Boolean).join(' — ')}
                    </span>
                  )}
                  <span className="tile-card-sub">
                    <i className="fa-solid fa-clock" /> {new Date(a.inspectorUpdatedAt).toLocaleString('uz-UZ')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}
