import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { apiFetch } from '../api.js';
import { Card, PageHeader, SearchInput } from '../ui/index.jsx';
import CaughtStudentDrawer from '../components/CaughtStudentDrawer.jsx';

// Mahallalar reytingi — huddi "Maktablar ro'yxati"ga o'xshash, lekin ushlangan
// o'quvchilar mahallasi bo'yicha guruhlangan. Reyting o'sish tartibida:
// eng KAM ushlangan mahalla 1-o'rinda turadi.
export default function AdminMahallas({ a }) {
  const { openPhotoModal } = useApp();
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [selStudent, setSelStudent] = useState(null);
  const [stuDrawerOpen, setStuDrawerOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/caught-students').catch(() => ({ students: [] }));
      setStudents(res.students || []);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [a.scope, a.district]);

  useEffect(() => { loadData(); }, [loadData]);

  const isRegion = a.scope === 'region';

  const mahallaStats = useMemo(() => {
    const map = new Map();
    students.forEach(s => {
      const mahalla = (s.mahalla || '').trim();
      if (!mahalla) return;
      const key = `${s.district || ''}||${mahalla.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          mahalla,
          district: s.district,
          districtName: s.districtName,
          caughtCount: 0,
          students: []
        });
      }
      const g = map.get(key);
      g.students.push(s);
      g.caughtCount += 1;
    });
    // Eng KAM ushlangan mahalla 1-o'rinda
    return Array.from(map.values())
      .sort((x, y) => x.caughtCount - y.caughtCount || x.mahalla.localeCompare(y.mahalla))
      .map((g, i) => ({ ...g, rank: i + 1 }));
  }, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return mahallaStats;
    return mahallaStats.filter(m =>
      m.mahalla.toLowerCase().includes(q) || (m.districtName || '').toLowerCase().includes(q)
    );
  }, [mahallaStats, query]);

  const totalCaught = students.filter(s => (s.mahalla || '').trim()).length;

  if (selected) {
    return (
      <>
        <PageHeader
          title={`${selected.mahalla} — Ushlangan o'quvchilar`}
          subtitle={`${isRegion ? (selected.districtName || '') + ' • ' : ''}${selected.students.length} ta ushlangan`}
          actions={<button className="btn btn-ghost" onClick={() => setSelected(null)}><i className="fa-solid fa-arrow-left" /> Orqaga</button>}
        />
        <Card icon="fa-solid fa-user-graduate" title="O'quvchilar ro'yxati" count={`${selected.students.length} ta`}>
          <div className="tile-grid mt-20">
            {selected.students.map(s => {
              const sPhotos = Array.isArray(s.photos) ? s.photos : [];
              return (
                <div key={s.id} className="tile-card" style={{ cursor: 'pointer' }}
                  onClick={() => { setSelStudent(s); setStuDrawerOpen(true); }}>
                  {sPhotos.length > 0 && (
                    <img
                      src={sPhotos[0]}
                      alt=""
                      style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }}
                      onClick={(e) => { e.stopPropagation(); openPhotoModal(sPhotos, 0); }}
                    />
                  )}
                  <span className="tile-card-title">{s.firstName} {s.lastName}</span>
                  <span className="tile-card-sub">{s.age} yosh</span>
                  <span className="tile-card-sub">{s.schoolName}</span>
                  <span className="tile-card-sub">{s.className} · {s.subsection}</span>
                  {(s.caughtLocation || s.caughtPlaceName) && (
                    <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                      <i className="fa-solid fa-location-dot" /> {[s.caughtLocation, s.caughtPlaceName].filter(Boolean).join(' — ')}
                    </span>
                  )}
                  {s.street && <span className="tile-card-sub"><i className="fa-solid fa-road" /> {s.street}</span>}
                  {s.inspectorName && (
                    <span className="tile-card-sub"><i className="fa-solid fa-user-shield" /> {s.inspectorName}</span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <CaughtStudentDrawer
          student={selStudent}
          open={stuDrawerOpen}
          onClose={() => { setStuDrawerOpen(false); setSelStudent(null); }}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Mahallalar ma'lumoti"
        subtitle={`${filtered.length} ta mahalla • ${totalCaught} ta ushlangan`}
      />
      <Card icon="fa-solid fa-location-dot" title="Mahallalar reytingi" count={`${filtered.length} ta`}>
        <SearchInput value={query} onChange={setQuery} placeholder="Mahalla nomi bo'yicha qidirish..." />
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          Reyting: eng kam ushlangan mahalla 1-o'rinda.
        </div>
        {loading ? (
          <div className="empty mt-20">Yuklanmoqda...</div>
        ) : filtered.length === 0 ? (
          <div className="tile-empty mt-20">Mahalla ma'lumoti kiritilgan qayd topilmadi.</div>
        ) : (
          <div className="tile-grid mt-20">
            {filtered.map(m => (
              <div key={m.key} className="tile-card" style={{ cursor: 'pointer', position: 'relative' }} onClick={() => setSelected(m)}>
                <span style={{ position: 'absolute', top: 8, left: 10, fontWeight: 700, fontSize: 13, color: 'var(--navy, #1e3a5f)' }}>#{m.rank}</span>
                <span className="tile-card-icon"><i className="fa-solid fa-location-dot" /></span>
                <span className="tile-card-title">{m.mahalla}</span>
                {isRegion && m.districtName && <span className="tile-card-sub">{m.districtName}</span>}
                <span className="tile-card-sub">
                  <b style={{ color: m.caughtCount > 0 ? 'var(--danger)' : 'var(--text3)' }}>{m.caughtCount}</b> ta ushlangan
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
