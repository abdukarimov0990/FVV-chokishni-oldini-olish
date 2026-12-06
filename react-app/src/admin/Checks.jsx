import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api.js';
import { Card, PageHeader, SearchInput } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import AdminViewControls from './AdminViewControls.jsx';
import { fmtDate } from '../utils.js';
import CaughtStudentDrawer from '../components/CaughtStudentDrawer.jsx';

export default function Checks({ a }) {
  const { openPhotoModal } = useApp();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    loadStudents();
  }, [a.requestedDate, a.startDate, a.endDate, a.viewMode]);

  async function loadStudents() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (a.viewMode === 'date') {
        params.append('date', a.requestedDate);
      } else if (a.viewMode === 'range') {
        params.append('dateFrom', a.startDate);
        params.append('dateTo', a.endDate);
      }

      const qs = params.toString();
      const [res, adRes] = await Promise.all([
        apiFetch(`/api/admin/caught-students?${qs}`).catch(() => ({ students: [] })),
        apiFetch(`/api/adults${qs ? '?' + qs : ''}`).catch(() => ({ adults: [] }))
      ]);
      const school = res.students || [];
      const adults = (adRes.adults || []).map(x => ({ ...x, _adult: true }));
      const merged = [...school, ...adults].sort((x, y) => (y.inspectorUpdatedAt || 0) - (x.inspectorUpdatedAt || 0));
      setStudents(merged);
    } catch (e) {
      console.error(e);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    const words = q.split(/\s+/).filter(w => w.length > 0);
    return students.filter(s => {
      const fullName = `${s.fullName || ''} ${s.firstName || ''} ${s.lastName || ''}`.toLowerCase();
      const reversedName = `${s.lastName || ''} ${s.firstName || ''}`.toLowerCase();
      const schoolName = (s.schoolName || '').toLowerCase();
      const className = (s.className || '').toLowerCase();
      const districtName = (s.districtName || '').toLowerCase();
      const inspectorName = (s.inspectorName || '').toLowerCase();
      const mahalla = (s.mahalla || '').toLowerCase();
      const age = String(s.age || '');

      const allText = `${fullName} ${reversedName} ${schoolName} ${className} ${districtName} ${inspectorName} ${mahalla} ${age}`;

      // Har bir so'z ma'lumotning har qanday qismida bo'lishi kerak
      return words.every(word => allText.includes(word));
    });
  }, [search, students]);

  let titleSub;
  if (a.viewMode === 'all') titleSub = 'Barcha davr';
  else if (a.viewMode === 'range') titleSub = `${a.startDate} — ${a.endDate}`;
  else titleSub = fmtDate(a.requestedDate);

  return (
    <>
      <PageHeader
        title="Qaydlar"
        subtitle={`${a.scopeLabel} • ${titleSub} • maktab o'quvchilari + 18+`}
        actions={<AdminViewControls a={a} />}
      />

      <Card title={`Ushlangan qaydlar — ${titleSub}`} icon="fa-solid fa-user-graduate" count={`${filteredStudents.length} ta`} noBody>
        <div style={{ padding: '16px 22px 0' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Qidiruv: ism, familiya, maktab, mahalla, inspektor..." />
        </div>
        <div style={{ padding: 16 }}>
          {loading ? (
            <div className="empty">Yuklanmoqda...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="empty">{search.trim() ? `"${search.trim()}" bo'yicha natija topilmadi` : 'Qayd yo\'q'}</div>
          ) : (
            <div className="tile-grid">
              {filteredStudents.map(s => {
                const sPhotos = Array.isArray(s.photos) ? s.photos : [];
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
                    {s.districtName && <span className="tile-card-sub">{s.districtName}</span>}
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
                      <i className="fa-solid fa-user-shield" /> {s.inspectorName}
                    </span>
                    {s.parentPhone && (
                      <span className="tile-card-sub">
                        <i className="fa-solid fa-phone" /> {s.parentPhone}
                      </span>
                    )}
                    {s.inspectorUpdatedAt && (
                      <span className="tile-card-sub">
                        <i className="fa-solid fa-clock" /> {new Date(s.inspectorUpdatedAt).toLocaleString('uz-UZ')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <CaughtStudentDrawer
        student={selected}
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setSelected(null); }}
      />
    </>
  );
}
