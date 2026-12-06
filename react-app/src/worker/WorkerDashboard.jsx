import { PageHeader, Stat, Card, Segmented, Button } from '../ui/index.jsx';
import { LineChart, BarChart, DonutChart } from '../ui/charts.jsx';
import { todayStr, fmtDate } from '../utils.js';
import { useApp } from '../AppContext.jsx';
import { apiFetch } from '../api.js';
import { useEffect, useState } from 'react';

export default function WorkerDashboard({ w, go }) {
  const { session } = useApp();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch(`/api/admin/caught-students?inspectorId=${w.user}`);
        setStudents(res.students || []);
      } catch (e) {
        console.error(e);
        setStudents([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [w.user]);

  const schoolCounts = {};
  students.forEach(s => {
    const name = s.schoolName || 'Noma\'lum';
    schoolCounts[name] = (schoolCounts[name] || 0) + 1;
  });
  const topSchools = Object.entries(schoolCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Mahallalar bo'yicha — nechta mahalladan bolalar ushlangani
  const mahallaCounts = {};
  students.forEach(s => {
    const m = (s.mahalla || '').trim();
    if (!m) return;
    mahallaCounts[m] = (mahallaCounts[m] || 0) + 1;
  });
  const topMahallas = Object.entries(mahallaCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const mahallas = Object.keys(mahallaCounts).length;

  const total = students.length;
  const schools = Object.keys(schoolCounts).length;
  const avgAge = students.length > 0 
    ? Math.round(students.reduce((sum, s) => sum + (s.age || 0), 0) / students.length) 
    : 0;

  return (
    <>
      <PageHeader
        title="Boshqaruv paneli"
        subtitle={`${w.workerName} — umumiy ko'rsatkichlar`}
        actions={
          <Button icon="fa-solid fa-school" onClick={() => go('schools')}>Maktablar</Button>
        }
      />

      {loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : (
        <>
          <div className="grid grid-4">
            <Stat filled label="Ushlangan o'quvchilar" value={total} icon="fa-solid fa-clipboard-list" sub="Jami" />
            <Stat label="Maktablar" value={schools} icon="fa-solid fa-school" sub="Ushlangan maktablar" />
            <Stat label="Mahallalar" value={mahallas} icon="fa-solid fa-location-dot" sub="Ushlangan joylar" />
            <Stat label="O'rtacha yosh" value={avgAge || '—'} icon="fa-solid fa-child" sub={avgAge ? 'yosh' : ''} />
          </div>

          <div className="grid grid-2 mt-20">
            <Card title="Maktablar bo'yicha" icon="fa-solid fa-chart-pie">
              {topSchools.length === 0
                ? <div className="chart-empty">Ma'lumot yo'q</div>
                : <DonutChart labels={topSchools.map(([m]) => m)} data={topSchools.map(([, n]) => n)} height="tall" />}
            </Card>
            <Card title="Mahallalar bo'yicha" icon="fa-solid fa-location-dot">
              {topMahallas.length === 0
                ? <div className="chart-empty">Ma'lumot yo'q</div>
                : <DonutChart labels={topMahallas.map(([m]) => m)} data={topMahallas.map(([, n]) => n)} height="tall" />}
            </Card>
          </div>

          <div className="mt-20">
            <Card title="Qayerda ushlangan" icon="fa-solid fa-location-dot">
              <div style={{ padding: 20 }}>
                {['Soy', 'Daryo', 'Kanal', 'Zovur', 'Membrana'].map(loc => {
                  const count = students.filter(s => s.caughtLocation === loc).length;
                  return (
                    <div key={loc} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                      <span>{loc}</span>
                      <span style={{ fontWeight: 'bold' }}>{count}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
