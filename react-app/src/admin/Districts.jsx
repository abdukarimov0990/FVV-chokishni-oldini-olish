import { useState } from 'react';
import { PageHeader, Drawer, Progress } from '../ui/index.jsx';
import { BarChart, DonutChart } from '../ui/charts.jsx';
import AdminViewControls from './AdminViewControls.jsx';
import { DISTRICTS } from '../constants.js';
import { useApp } from '../AppContext.jsx';
import { useSchoolStats } from '../hooks/useSchoolStats.js';

export default function Districts({ a }) {
  const { session } = useApp();
  const { records, schoolsList, loading } = useSchoolStats(session, {
    date: a.requestedDate,
    dateFrom: a.startDate,
    dateTo: a.endDate,
    viewMode: a.viewMode
  });
  const [open, setOpen] = useState(null);

  const stats = DISTRICTS.filter(d => d.scope === 'district').map(district => {
    const districtRecords = records.filter(r => r.district === district.id);
    const ages = districtRecords.map(r => Number(r.age)).filter(x => x > 0);
    const registeredSchools = schoolsList.filter(s => s.district === district.id).length;
    const c = {
      total: districtRecords.length,
      schools: registeredSchools || new Set(districtRecords.map(r => r.schoolId)).size,
      mahallas: new Set(districtRecords.map(r => r.classId)).size,
      workers: new Set(districtRecords.map(r => r.inspectorId)).size,
      avgAge: ages.length ? Math.round(ages.reduce((s, x) => s + x, 0) / ages.length) : 0
    };
    const activityRate = c.total > 0 ? Math.min(100, (c.workers / 8) * 100) : 0;
    const ratingScore = Math.round(c.total * 0.7 + c.workers * 10 * 0.3);
    return { district, records: districtRecords, ...c, activityRate, ratingScore };
  }).sort((x, y) => y.ratingScore - x.ratingScore);

  return (
    <>
      <PageHeader title="Tumanlar reytingi" subtitle="Tuman kartasini bosib tafsilotlarni ko'ring" actions={<AdminViewControls a={a} />} />

      {loading ? <div className="empty">Yuklanmoqda...</div> : (
        <div className="grid grid-auto">
          {stats.map((ds, i) => (
            <div className={`rank-card ${i === 0 ? 'top' : ''}`} key={ds.district.id} onClick={() => setOpen(ds)}>
              <div className="rank-card-head">
                <div className="rank-no">{i + 1}</div>
                <div>
                  <div className="rank-name">{ds.district.name}</div>
                  <div className="rank-meta">{ds.workers} ta inspektor • {ds.total} ta qayd</div>
                </div>
                <div className="rank-score"><b>{ds.ratingScore}</b><span>Reyting</span></div>
              </div>
              <div className="mini-stats">
                <div className="mini-stat"><b>{ds.total}</b><span>Qaydlar</span></div>
                <div className="mini-stat"><b>{ds.mahallas}</b><span>Sinflar</span></div>
                <div className="mini-stat"><b>{ds.schools}</b><span>Maktablar</span></div>
                <div className="mini-stat"><b>{ds.avgAge || '—'}</b><span>O'rt. yosh</span></div>
              </div>
              <div className="mt-16"><Progress value={ds.activityRate} label="Faollik" right={`${ds.activityRate.toFixed(0)}%`} /></div>
            </div>
          ))}
        </div>
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.district.name} subtitle={`Reyting: ${open?.ratingScore} • ${open?.total} ta qayd`}>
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
            {(() => {
              const LOCS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];
              const entries = LOCS
                .map(loc => [loc, open.records.filter(r => r.caughtLocation === loc).length])
                .filter(([, n]) => n > 0);
              return (
                <>
                  <div className="section-title mt-20">Qayerda ushlangan</div>
                  {entries.length === 0
                    ? <div className="tile-empty">Ma'lumot yo'q</div>
                    : <DonutChart labels={entries.map(([l]) => l)} data={entries.map(([, n]) => n)} height="sm" />}
                </>
              );
            })()}
            <div className="section-title mt-20">Ushlangan bolalar ({open.records.length})</div>
            <div className="tile-grid">
              {open.records.map(r => (
                <div key={r.id} className="tile-card tile-card-sm" style={{ cursor: 'default' }}>
                  <span className="tile-card-title">{r.firstName} {r.lastName}</span>
                  <span className="tile-card-sub">{r.schoolName} · {r.className}</span>
                  <span className="tile-card-sub">{r.age} yosh</span>
                </div>
              ))}
              {!open.records.length && <div className="tile-empty">Qayd yo'q</div>}
            </div>
          </>
        )}
      </Drawer>
    </>
  );
}
