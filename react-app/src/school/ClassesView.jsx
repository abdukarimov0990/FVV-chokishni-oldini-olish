import { useState } from 'react';
import { Button, Card, Field } from '../ui/index.jsx';

export default function ClassesView({ school, division, onOpen }) {
  const [name, setName] = useState('');
  const classes = school.structure.classes.filter(c => c.divisionId === division.id);

  async function addClass() {
    if (!name.trim()) return;
    await school.addClass(division.id, name);
    setName('');
  }

  const prefix = division.name.replace(/-sinf/i, '').trim();

  return (
    <>
      <Card title={`${division.name} — sinflar`} icon="fa-solid fa-door-open">
        <div className="form-grid">
          <Field label="Sinf nomi">
            <input className="input" value={name} placeholder={`Masalan: ${prefix}-A`}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addClass(); }} />
          </Field>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <Button icon="fa-solid fa-plus" onClick={addClass}>Qo'shish</Button>
          </div>
        </div>
        <div className="quick-tags mt-16">
          {['A', 'B', 'V', 'G', 'D'].map(letter => (
            <button key={letter} type="button" className="quick-tag"
              onClick={() => school.addClass(division.id, `${prefix}-${letter}`)}>
              {prefix}-{letter}
            </button>
          ))}
        </div>
      </Card>

      <div className="tile-grid mt-20">
        {classes.map(c => {
          const count = school.structure.students.filter(s => s.classId === c.id).length;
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
