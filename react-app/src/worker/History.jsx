import { useMemo, useState } from 'react';
import { PageHeader, Card, Segmented, SearchInput } from '../ui/index.jsx';
import CheckTable from '../components/CheckTable.jsx';
import CheckDetailDrawer from '../components/CheckDetailDrawer.jsx';
import { todayStr, fmtDate, getChildFullName } from '../utils.js';

export default function History({ w, go }) {
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const today = todayStr();

  const visible = w.viewMode === 'all' ? w.getAllWorkerChecks() : w.getWorkerChecks(w.selectedDate || today);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visible;
    return visible.filter(c =>
      getChildFullName(c).toLowerCase().includes(q) ||
      (c.firstName || '').toLowerCase().includes(q) ||
      (c.lastName || '').toLowerCase().includes(q) ||
      (c.mahalla || '').toLowerCase().includes(q) ||
      (c.street || '').toLowerCase().includes(q) ||
      (c.school || '').toLowerCase().includes(q) ||
      String(c.age || '').includes(q)
    );
  }, [search, visible]);

  return (
    <>
      <PageHeader
        title="Qaydlar tarixi"
        subtitle="Qatorni bosib batafsil ko'ring"
        actions={
          <>
            <Segmented value={w.viewMode} onChange={w.setViewMode}
              options={[{ value: 'date', label: 'Tanlangan kun' }, { value: 'all', label: 'Barcha' }]} />
            <input type="date" className="input input-date" value={w.selectedDate} disabled={w.viewMode === 'all'}
              onChange={e => { w.setSelectedDate(e.target.value || today); w.setViewMode('date'); }} />
          </>
        }
      />

      <Card
        title={w.viewMode === 'all' ? 'Barcha qaydlar' : `${fmtDate(w.selectedDate || today)} qaydlari`}
        icon="fa-solid fa-list-check"
        count={`${filtered.length} ta`}
        noBody
      >
        <div style={{ padding: '16px 22px 0' }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Qidiruv: ism, familiya, mahalla, maktab..." />
        </div>
        <div style={{ padding: 16 }}>
          <CheckTable
            checks={filtered}
            onRowClick={setDetail}
            emptyText={search.trim() ? `"${search.trim()}" bo'yicha natija topilmadi` : "Qayd yo'q"}
          />
        </div>
      </Card>

      <CheckDetailDrawer
        check={detail}
        onClose={() => setDetail(null)}
        onEdit={(c) => { setDetail(null); w.startEdit(c); go('new-check'); }}
      />
    </>
  );
}
