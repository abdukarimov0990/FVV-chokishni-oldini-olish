import { useState } from 'react';
import { Button, Card, Field } from '../ui/index.jsx';

const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));
const SUBSECTIONS = ['A', 'B', 'D', 'E', 'V', 'G'];

export default function ClassesGrid({ school, onOpen }) {
  const [selectedGrade, setSelectedGrade] = useState('1');
  const [customSubsection, setCustomSubsection] = useState('');
  const classes = [...(school.structure.classes || [])].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  async function addClass(subsection) {
    const subsectionValue = subsection || customSubsection.trim();
    if (!subsectionValue) return;
    await school.addClass(selectedGrade, subsectionValue);
    setCustomSubsection('');
  }

  return (
    <>
      <Card title="Yangi sinf qo'shish" icon="fa-solid fa-plus">
        <div className="form-grid">
          <Field label="Sinf (1-11)">
            <select className="input" value={selectedGrade} onChange={e => setSelectedGrade(e.target.value)}>
              {GRADES.map(g => <option key={g} value={g}>{g}-sinf</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-16">
          <div className="section-title">Guruh tanlang</div>
          <div className="quick-tags">
            {SUBSECTIONS.map(sub => (
              <button key={sub} type="button" className="quick-tag" onClick={() => addClass(sub)}>
                {selectedGrade}-{sub}
              </button>
            ))}
          </div>
        </div>
        <div className="form-grid mt-16">
          <Field label="Yoki boshqa guruh nomi">
            <input className="input" value={customSubsection} placeholder="Masalan: C"
              onChange={e => setCustomSubsection(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addClass(); }} />
          </Field>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button icon="fa-solid fa-plus" onClick={() => addClass()}>Qo'shish</Button>
          </div>
        </div>
      </Card>

      <div className="tile-grid mt-20">
        {classes.map(c => {
          const count = (school.structure.students || []).filter(s => s.classId === c.id).length;
          return (
            <button key={c.id} type="button" className="tile-card" onClick={() => onOpen(c)}>
              <span className="tile-card-icon"><i className="fa-solid fa-users" /></span>
              <span className="tile-card-title">{c.name}</span>
              <span className="tile-card-sub">{count} ta o'quvchi</span>
            </button>
          );
        })}
        {!classes.length && (
          <div className="tile-empty">Hali sinf yo'q. Yuqoridan qo'shing.</div>
        )}
      </div>
    </>
  );
}
