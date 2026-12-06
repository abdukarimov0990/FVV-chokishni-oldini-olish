import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { Button, Card, Field } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';

export default function CaughtStudents({ a }) {
  const { openPhotoModal } = useApp();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [inspectorId, setInspectorId] = useState('');

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setDate(today);
    setDateFrom(today);
    setDateTo(today);
  }, []);

  useEffect(() => {
    loadStudents();
  }, [date, dateFrom, dateTo, districtId, inspectorId]);

  async function loadStudents() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (date) params.append('date', date);
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      if (districtId) params.append('districtId', districtId);
      if (inspectorId) params.append('inspectorId', inspectorId);
      
      const res = await apiFetch(`/api/admin/caught-students?${params.toString()}`);
      setStudents(res.students || []);
    } catch (e) {
      console.error(e);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Card title="Filtrlar" icon="fa-solid fa-filter">
        <div className="form-grid">
          <Field label="Sana">
            <input 
              type="date" 
              className="input" 
              value={date} 
              onChange={e => setDate(e.target.value)} 
            />
          </Field>
          <Field label="Dan">
            <input 
              type="date" 
              className="input" 
              value={dateFrom} 
              onChange={e => setDateFrom(e.target.value)} 
            />
          </Field>
          <Field label="Gacha">
            <input 
              type="date" 
              className="input" 
              value={dateTo} 
              onChange={e => setDateTo(e.target.value)} 
            />
          </Field>
          {a.scope === 'region' && (
            <Field label="Tuman">
              <select 
                className="input" 
                value={districtId} 
                onChange={e => setDistrictId(e.target.value)}
              >
                <option value="">Barcha</option>
                {a.districts.filter(d => d.scope === 'district').map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Inspektor">
            <input 
              className="input" 
              placeholder="Inspektor ID"
              value={inspectorId}
              onChange={e => setInspectorId(e.target.value)}
            />
          </Field>
        </div>
        <div className="row mt-16">
          <Button icon="fa-solid fa-rotate" onClick={loadStudents}>Yangilash</Button>
        </div>
      </Card>

      <Card title={`Ushlangan o'quvchilar (${students.length})`} icon="fa-solid fa-user-graduate" count={students.length}>
        {loading ? (
          <div className="empty">Yuklanmoqda...</div>
        ) : students.length === 0 ? (
          <div className="empty">Ushlangan o'quvchi yo'q</div>
        ) : (
          <div className="tile-grid">
            {students.map(s => {
              const sPhotos = Array.isArray(s.photos) ? s.photos : [];
              return (
                <div key={s.id} className="tile-card">
                  {sPhotos.length > 0 && (
                    <img 
                      src={sPhotos[0]} 
                      alt="" 
                      style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover', marginBottom: 8 }}
                      onClick={() => openPhotoModal(sPhotos, 0)}
                    />
                  )}
                  <span className="tile-card-title">{s.firstName} {s.lastName}</span>
                  <span className="tile-card-sub">{s.age} yosh</span>
                  <span className="tile-card-sub">{s.schoolName}</span>
                  <span className="tile-card-sub">{s.className} · {s.subsection}</span>
                  <span className="tile-card-sub">{s.districtName}</span>
                  {s.caughtLocation && (
                    <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                      <i className="fa-solid fa-location-dot" /> {s.caughtLocation}
                    </span>
                  )}
                  <span className="tile-card-sub">
                    <i className="fa-solid fa-user-shield" /> {s.inspectorName}
                  </span>
                  <span className="tile-card-sub">
                    <i className="fa-solid fa-phone" /> {s.parentPhone}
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
