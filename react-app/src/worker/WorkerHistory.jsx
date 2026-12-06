import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { Card, PageHeader, SearchInput } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import CaughtStudentDrawer from '../components/CaughtStudentDrawer.jsx';

export default function WorkerHistory({ w }) {
  const { openPhotoModal } = useApp();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    setLoading(true);
    try {
      const [res, adRes] = await Promise.all([
        apiFetch(`/api/admin/caught-students?inspectorId=${w.user}`).catch(() => ({ students: [] })),
        apiFetch('/api/adults').catch(() => ({ adults: [] }))
      ]);
      const school = res.students || [];
      const adults = (adRes.adults || []).map(x => ({ ...x, _adult: true }));
      setStudents([...school, ...adults].sort((x, y) => (y.inspectorUpdatedAt || 0) - (x.inspectorUpdatedAt || 0)));
    } catch (e) {
      console.error(e);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }

  const filtered = students.filter(s => {
    const q = searchQuery.toLowerCase();
    return (
      (s.fullName || '').toLowerCase().includes(q) ||
      (s.firstName || '').toLowerCase().includes(q) ||
      (s.lastName || '').toLowerCase().includes(q) ||
      (s.schoolName || '').toLowerCase().includes(q) ||
      (s.className || '').toLowerCase().includes(q) ||
      (s.mahalla || '').toLowerCase().includes(q)
    );
  });

  return (
    <>
      <PageHeader
        title="Qaydlar tarixi"
        subtitle={`Jami ${students.length} ta qayd (maktab o'quvchilari + 18+)`}
      />
      <Card icon="fa-solid fa-magnifying-glass">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Ism, familiya, maktab, mahalla bo'yicha qidirish..."
        />
      </Card>

      {loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : filtered.length === 0 ? (
        <div className="empty">{searchQuery ? 'Natija topilmadi' : 'Hali qayd yo\'q'}</div>
      ) : (
        <div className="tile-grid mt-20">
          {filtered.map(s => {
            const sPhotos = Array.isArray(s.photos) ? s.photos : [];
            const date = new Date(s.inspectorUpdatedAt).toLocaleString('uz-UZ');
            return (
              <div key={s.id} className="tile-card" style={{ cursor: 'pointer' }}
                onClick={() => { setSelected(s); setDrawerOpen(true); }}>
                {sPhotos.length > 0 && (
                  <img
                    src={sPhotos[0]}
                    alt=""
                    style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover', marginBottom: 8 }}
                    onClick={(e) => { e.stopPropagation(); openPhotoModal(sPhotos, 0); }}
                  />
                )}
                <span className="tile-card-title">
                  {s.fullName || `${s.firstName || ''} ${s.lastName || ''}`.trim()}
                  {s._adult && <span className="badge" style={{ marginLeft: 6 }}>18+</span>}
                </span>
                <span className="tile-card-sub">{s.age} yosh</span>
                {s.schoolName && <span className="tile-card-sub">{s.schoolName}</span>}
                {s.className && <span className="tile-card-sub">{s.className}{s.subsection ? ' · ' + s.subsection : ''}</span>}
                {(s.caughtLocation || s.caughtPlaceName) && (
                  <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                    <i className="fa-solid fa-location-dot" /> {[s.caughtLocation, s.caughtPlaceName].filter(Boolean).join(' — ')}
                  </span>
                )}
                {(s.mahalla || s.street) && (
                  <span className="tile-card-sub">
                    <i className="fa-solid fa-map-pin" /> {[s.mahalla, s.street].filter(Boolean).join(', ')}
                  </span>
                )}
                <span className="tile-card-sub">
                  <i className="fa-solid fa-clock" /> {date}
                </span>
                {s.parentPhone && (
                  <span className="tile-card-sub">
                    <i className="fa-solid fa-phone" /> {s.parentPhone}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CaughtStudentDrawer
        student={selected}
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setSelected(null); }}
      />
    </>
  );
}
