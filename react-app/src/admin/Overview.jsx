import { PageHeader, Stat, Card } from '../ui/index.jsx';
import { LineChart, DonutChart, BarChart } from '../ui/charts.jsx';
import AdminViewControls from './AdminViewControls.jsx';
import { DISTRICTS } from '../constants.js';
import { fmtDate } from '../utils.js';
import { useApp } from '../AppContext.jsx';
import { useSchoolStats } from '../hooks/useSchoolStats.js';

export default function Overview({ a }) {
  const { session } = useApp();
  const { stats, records, trend, loading } = useSchoolStats(session, {
    date: a.requestedDate,
    dateFrom: a.startDate,
    dateTo: a.endDate,
    viewMode: a.viewMode
  });

  const trendLabels = trend.map(t => t.label);
  const recordSeries = trend.map(t => t.total);
  const schoolSeries = trend.map(t => t.schools);

  const schoolCounts = {};
  records.forEach(r => {
    const name = r.schoolName || 'Noma\'lum';
    schoolCounts[name] = (schoolCounts[name] || 0) + 1;
  });
  const topSchools = Object.entries(schoolCounts).sort((x, y) => y[1] - x[1]).slice(0, 5);

  // Calculate schools with no caught students
  const schoolsWithCaught = new Set(records.map(r => r.schoolName).filter(Boolean));
  const schoolsWithNoCaught = Math.max(0, stats.schools - schoolsWithCaught.size);

  // Mahallalar bo'yicha statistika
  const mahallaStats = {};
  records.forEach(r => {
    const m = (r.mahalla || '').trim();
    if (!m) return;
    mahallaStats[m] = (mahallaStats[m] || 0) + 1;
  });
  const topMahallas = Object.entries(mahallaStats).sort((x, y) => y[1] - x[1]).slice(0, 8);
  const mahallaCount = Object.keys(mahallaStats).length;

  // Sinflar bo'yicha statistika — viloyat "Umumiy" sahifasi uchun (tuman admin mahalla ko'radi)
  const isRegion = a.scope === 'region';
  const classStats = {};
  records.forEach(r => {
    const className = r.className || 'Noma\'lum';
    classStats[className] = (classStats[className] || 0) + 1;
  });
  const topClasses = Object.entries(classStats).sort((x, y) => y[1] - x[1]).slice(0, 8);

  // Qayerda ushlangan (Soy/Daryo/Kanal/Zovur/Membrana) — tuman admin dashboardida
  const CAUGHT_LOCATIONS = ['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'];
  const locationEntries = CAUGHT_LOCATIONS
    .map(loc => [loc, records.filter(r => r.caughtLocation === loc).length])
    .filter(([, n]) => n > 0);

  const breakdown = a.scope === 'region' ? districtBreakdownFromRecords(records) : schoolBreakdownFromRecords(records);

  let titleSub;
  if (a.viewMode === 'all') titleSub = 'Barcha davr';
  else if (a.viewMode === 'range') titleSub = `${a.startDate} — ${a.endDate}`;
  else titleSub = fmtDate(a.requestedDate);

  return (
    <>
      <PageHeader
        title="Umumiy ko'rsatkichlar"
        subtitle={`${a.scopeLabel} • ${titleSub}`}
        actions={<AdminViewControls a={a} />}
      />

      {loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : (
        <>
          <div className="grid grid-4">
            <Stat filled label="Ushlangan bolalar" value={stats.total} icon="fa-solid fa-clipboard-list" sub="Inspektor qaydlari" />
            <Stat label="Maktablar" value={stats.schools} icon="fa-solid fa-school" sub="Ro'yxatdan o'tgan" />
            {isRegion
              ? <Stat label="Sinflar" value={stats.mahallas} icon="fa-solid fa-door-open" sub="Qayd bo'lgan" />
              : <Stat label="Mahallalar" value={mahallaCount} icon="fa-solid fa-location-dot" sub="Ushlangan joylar" />}
            <Stat label="O'rtacha yosh" value={stats.avgAge || '—'} icon="fa-solid fa-child" sub={stats.avgAge ? 'yosh' : ''} />
          </div>
          <div className="grid grid-2 mt-16">
            <Stat label="Faol inspektorlar" value={stats.workers} icon="fa-solid fa-user-group" />
            <Stat label="O'quvchi ushlanmagan maktablar" value={schoolsWithNoCaught} icon="fa-solid fa-database" />
          </div>

          <div className="grid grid-2 mt-20">
            <Card title="Oxirgi 14 kunlik faollik" icon="fa-solid fa-chart-line">
              <LineChart
                labels={trendLabels}
                series={[
                  { label: 'Ushlangan bolalar', data: recordSeries },
                  { label: 'Maktablar', data: schoolSeries }
                ]}
              />
            </Card>
            {a.scope === 'region' ? (
              <Card title="Maktablar bo'yicha" icon="fa-solid fa-chart-pie">
                {topSchools.length === 0
                  ? <div className="chart-empty">Ma'lumot yo'q</div>
                  : <DonutChart labels={topSchools.map(([m]) => m)} data={topSchools.map(([, n]) => n)} height="tall" />}
              </Card>
            ) : (
              <Card title="Qayerda ushlangan" icon="fa-solid fa-location-dot">
                {locationEntries.length === 0
                  ? <div className="chart-empty">Ma'lumot yo'q</div>
                  : <DonutChart labels={locationEntries.map(([l]) => l)} data={locationEntries.map(([, n]) => n)} height="tall" />}
              </Card>
            )}
          </div>

          <Card
            title={a.scope === 'region' ? 'Tumanlar bo\'yicha qaydlar' : 'Maktablar bo\'yicha qaydlar'}
            icon="fa-solid fa-chart-column"
          >
            {breakdown.labels.length === 0
              ? <div className="chart-empty">Ma'lumot yo'q</div>
              : <BarChart labels={breakdown.labels} data={breakdown.data} horizontal height="tall" />}
          </Card>

          <div className="grid grid-2 mt-20">
            {isRegion ? (
              <Card title="Eng ko'p ushlangan sinflar" icon="fa-solid fa-door-open" count={`${topClasses.length} ta sinf`}>
                {topClasses.length === 0 ? (
                  <div className="empty">Ma'lumot yo'q</div>
                ) : (
                  <div className="tile-grid mt-20">
                    {topClasses.map(([className, count]) => (
                      <div key={className} className="tile-card" style={{ cursor: 'default' }}>
                        <span className="tile-card-icon"><i className="fa-solid fa-door-open" /></span>
                        <span className="tile-card-title">{className}</span>
                        <span className="tile-card-sub">
                          <b style={{ color: 'var(--danger)' }}>{count}</b> ta ushlangan
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ) : (
              <Card title="Eng ko'p ushlangan mahallalar" icon="fa-solid fa-location-dot" count={`${topMahallas.length} ta mahalla`}>
                {topMahallas.length === 0 ? (
                  <div className="empty">Ma'lumot yo'q</div>
                ) : (
                  <div className="tile-grid mt-20">
                    {topMahallas.map(([mahalla, count]) => (
                      <div key={mahalla} className="tile-card" style={{ cursor: 'default' }}>
                        <span className="tile-card-icon"><i className="fa-solid fa-location-dot" /></span>
                        <span className="tile-card-title">{mahalla}</span>
                        <span className="tile-card-sub">
                          <b style={{ color: 'var(--danger)' }}>{count}</b> ta ushlangan
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            <Card title="So'nggi ushlangan o'quvchilar" icon="fa-solid fa-user-graduate" count={`${records.length} ta`}>
              {records.length === 0 ? (
                <div className="empty">Ma'lumot yo'q</div>
              ) : (
                <div className="tile-grid mt-20">
                  {records.slice(0, 8).map(r => (
                    <div key={r.id} className="tile-card" style={{ cursor: 'default' }}>
                      <span className="tile-card-icon"><i className="fa-solid fa-user-graduate" /></span>
                      <span className="tile-card-title">{r.firstName} {r.lastName}</span>
                      <span className="tile-card-sub">{r.age} yosh</span>
                      <span className="tile-card-sub">{r.schoolName}</span>
                      <span className="tile-card-sub">{r.className}</span>
                      {r.inspectorName && (
                        <span className="tile-card-sub">
                          <i className="fa-solid fa-user-shield" /> {r.inspectorName}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function districtBreakdownFromRecords(records) {
  const items = DISTRICTS.filter(d => d.scope === 'district').map(d => {
    const total = records.filter(r => r.district === d.id).length;
    return { name: d.name, total };
  }).filter(x => x.total > 0).sort((x, y) => y.total - x.total).slice(0, 12);
  return { labels: items.map(i => i.name), data: items.map(i => i.total) };
}

function schoolBreakdownFromRecords(records) {
  const counts = {};
  records.forEach(r => {
    const name = r.schoolName || 'Noma\'lum';
    counts[name] = (counts[name] || 0) + 1;
  });
  const items = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return { labels: items.map(([n]) => n), data: items.map(([, t]) => t) };
}
