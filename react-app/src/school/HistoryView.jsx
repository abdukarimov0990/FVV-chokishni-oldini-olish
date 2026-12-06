import { useMemo, useState } from 'react';
import { Card, SearchInput } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';

export default function HistoryView({ school }) {
  const { openPhotoModal } = useApp();
  const [search, setSearch] = useState('');

  // Faqat ushlangan o'quvchilar
  const caughtStudents = useMemo(() => {
    return (school.structure.students || [])
      .filter(s => s.inspectorUpdatedAt)
      .map(s => {
        const division = (school.structure.divisions || []).find(d => d.id === s.divisionId);
        const klass = (school.structure.classes || []).find(c => c.id === s.classId);
        return {
          ...s,
          divisionName: division?.name || '',
          className: klass?.name || ''
        };
      })
      .sort((a, b) => (b.inspectorUpdatedAt || 0) - (a.inspectorUpdatedAt || 0));
  }, [school.structure]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return caughtStudents;
    return caughtStudents.filter(s =>
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      (s.className || '').toLowerCase().includes(q) ||
      (s.parentName || '').toLowerCase().includes(q) ||
      (s.parentPhone || '').includes(q)
    );
  }, [caughtStudents, search]);

  return (
    <>
      <Card
        title="Ushlangan o'quvchilar"
        icon="fa-solid fa-exclamation-triangle"
        count={`${filtered.length} ta`}
      >
        <SearchInput value={search} onChange={setSearch} placeholder="Qidiruv: ism, familiya, sinf, ota-ona..." />
      </Card>

      <div className="tile-grid mt-20">
        {filtered.map(s => {
          const photos = Array.isArray(s.photos) ? s.photos : [];
          return (
            <div key={s.id} className="tile-card tile-card-sm" style={{ cursor: 'default' }}>
              {photos.length > 0 && (
                <img src={photos[0]} alt=""
                  style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6, cursor: 'pointer' }}
                  onClick={() => openPhotoModal(photos, 0)} />
              )}
              <span className="tile-card-title">{s.firstName} {s.lastName}</span>
              <span className="tile-card-sub">{s.age} yosh · {s.className || '—'}</span>
              <span className="tile-card-sub">{s.parentName} · {s.parentPhone}</span>
              {s.inspectorName && (
                <span className="tile-card-sub" style={{ color: 'var(--accent)', fontSize: 11 }}>Inspektor: {s.inspectorName}</span>
              )}
              {s.inspectorUpdatedAt && (
                <span className="tile-card-sub" style={{ fontSize: 11 }}>
                  {new Date(s.inspectorUpdatedAt).toLocaleDateString('uz-UZ')}
                </span>
              )}
              {s.caughtLocation && (
                <span className="tile-card-sub" style={{ color: 'var(--danger)', fontSize: 11 }}>
                  <i className="fa-solid fa-location-dot" /> {s.caughtLocation}
                </span>
              )}
            </div>
          );
        })}
        {!filtered.length && (
          <div className="tile-empty">
            {search.trim() ? `"${search.trim()}" bo'yicha natija topilmadi` : 'Ushlangan o\'quvchi yo\'q'}
          </div>
        )}
      </div>
    </>
  );
}
