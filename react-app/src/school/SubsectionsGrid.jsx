import { useState } from 'react';
import { Button, Card, Field } from '../ui/index.jsx';

const SUBSECTIONS = ['A', 'B', 'D', 'E', 'V', 'G'];

export default function SubsectionsGrid({ school, grade, onOpen, onBack }) {
  const [customSubsection, setCustomSubsection] = useState('');
  const classes = (school.structure.classes || [])
    .filter(c => String(c.grade) === String(grade))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  async function addClass(subsection) {
    const subsectionValue = subsection || customSubsection.trim();
    if (!subsectionValue) return;
    const klass = await school.addClass(grade, subsectionValue);
    setCustomSubsection('');
    if (klass) onOpen(klass);
  }

  return (
    <>
      <Card title={`${grade}-sinf — Guruhlar`} icon="fa-solid fa-layer-group">
        <div className="quick-tags">
          {SUBSECTIONS.map(sub => (
            <button key={sub} type="button" className="quick-tag" onClick={() => addClass(sub)}>
              {grade}-{sub}
            </button>
          ))}
        </div>
        <div className="form-grid mt-16">
          <Field label="Boshqa guruh nomi">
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
          <div className="tile-empty">Hali guruh yo'q. Yuqoridan qo'shing.</div>
        )}
      </div>
    </>
  );
}
