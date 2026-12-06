import { useMemo, useState } from 'react';
import { PageHeader, Drawer } from '../ui/index.jsx';
import { BarChart } from '../ui/charts.jsx';
import AdminViewControls from './AdminViewControls.jsx';
import { DISTRICTS, districtNameById } from '../constants.js';
import { useApp } from '../AppContext.jsx';
import { useSchoolStats } from '../hooks/useSchoolStats.js';

export default function Inspectors({ a }) {
  const { session } = useApp();
  const { records, loading } = useSchoolStats(session, {
    date: a.requestedDate,
    dateFrom: a.startDate,
    dateTo: a.endDate,
    viewMode: a.viewMode
  });
  const [open, setOpen] = useState(null);
  const isRegion = a.scope === 'region';

  const stats = useMemo(() => {
    const map = new Map();
    records.forEach(r => {
      const key = `${r.district}:${r.inspectorId}`;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          worker: r.inspectorId,
          district: r.district,
          districtName: r.districtName || districtNameById(r.district),
          name: r.inspectorName || r.inspectorId,
          records: []
        });
      }
      map.get(key).records.push(r);
    });

    return Array.from(map.values()).map(item => {
      const ages = item.records.map(r => Number(r.age)).filter(x => x > 0);
      return {
        ...item,
        total: item.records.length,
        schools: new Set(item.records.map(r => r.schoolId)).size,
        mahallas: new Set(item.records.map(r => r.classId)).size,
        avgAge: ages.length ? Math.round(ages.reduce((s, x) => s + x, 0) / ages.length) : 0
      };
    }).sort((x, y) => y.total - x.total || x.districtName.localeCompare(y.districtName) || x.name.localeCompare(y.name));
  }, [records]);

  return (
    <>
      <PageHeader
        title="Inspektorlar reytingi"
        subtitle={isRegion
          ? `Andijon viloyati • ${stats.length} ta inspektor • kartani bosib tafsilotni ko'ring`
          : `${districtNameById(a.district)} • kartani bosib tafsilotni ko'ring`}
        actions={<AdminViewControls a={a} />}
      />

      {loading ? <div className="empty">Yuklanmoqda...</div> : (
        <div className="grid grid-auto">
          {stats.map((it, i) => (
            <div className={`rank-card ${i === 0 ? 'top' : ''}`} key={it.id} onClick={() => setOpen(it)}>
              <div className="rank-card-head">
                <div className="rank-no">{i + 1}</div>
                <div>
                  <div className="rank-name">{it.name}</div>
                  <div className="rank-meta">
                    {isRegion ? `${it.districtName} • ` : ''}{it.total} ta qayd
                  </div>
                </div>
                <div className="rank-score"><b>{it.total}</b><span>Qaydlar</span></div>
              </div>
              <div className="mini-stats">
                <div className="mini-stat"><b>{it.total}</b><span>Qaydlar</span></div>
                <div className="mini-stat"><b>{it.mahallas}</b><span>Sinflar</span></div>
                <div className="mini-stat"><b>{it.schools}</b><span>Maktablar</span></div>
                <div className="mini-stat"><b>{it.avgAge || '—'}</b><span>O'rt. yosh</span></div>
              </div>
            </div>
          ))}
          {!stats.length && <div className="tile-empty">Hali inspektor qaydlari yo'q</div>}
        </div>
      )}

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.name}
        subtitle={open ? `${isRegion ? `${open.districtName} • ` : ''}${open.total} ta qayd` : ''}
      >
        {open && (
          <>
            <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
              <div className="kpi"><b>{open.total}</b><span>Qaydlar</span></div>
              <div className="kpi"><b>{open.mahallas}</b><span>Sinflar</span></div>
              <div className="kpi"><b>{open.schools}</b><span>Maktablar</span></div>
              <div className="kpi"><b>{open.avgAge || '—'}</b><span>O'rt. yosh</span></div>
            </div>
            <div className="section-title mt-20">Ko'rsatkichlar</div>
            <BarChart labels={['Qaydlar', 'Sinflar', 'Maktablar']} data={[open.total, open.mahallas, open.schools]} perBarColor height="sm" />
            <div className="section-title mt-20">Qaydlar ({open.records.length})</div>
            <div className="tile-grid">
              {open.records.map(r => (
                <div key={r.id} className="tile-card tile-card-sm" style={{ cursor: 'default' }}>
                  <span className="tile-card-title">{r.firstName} {r.lastName}</span>
                  <span className="tile-card-sub">{r.schoolName} · {r.className}</span>
                  <span className="tile-card-sub">{r.age} yosh</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Drawer>
    </>
  );
}
