import { useState } from 'react';
import { Button, Card, Field } from '../ui/index.jsx';

const QUICK = Array.from({ length: 11 }, (_, i) => `${i + 1}-sinf`);

export default function DivisionsGrid({ school, onOpen }) {
  const [name, setName] = useState('');
  const divisions = [...school.structure.divisions].sort((a, b) => (a.order || 0) - (b.order || 0));

  async function addCustom() {
    if (!name.trim()) return;
    await school.addDivision(name);
    setName('');
  }

  return (
    <>
      <Card title="Yangi bo'lim qo'shish" icon="fa-solid fa-plus">
        <div className="form-grid">
          <Field label="Bo'lim nomi yoki raqami">
            <input className="input" value={name} placeholder="Masalan: 5-sinf"
              onChange={e => setName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addCustom(); }} />
          </Field>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button icon="fa-solid fa-plus" onClick={addCustom}>Qo'shish</Button>
          </div>
        </div>
        <div className="quick-tags mt-16">
          {QUICK.map(item => (
            <button key={item} type="button" className="quick-tag" onClick={() => school.addDivision(item)}>
              {item}
            </button>
          ))}
        </div>
      </Card>

      <div className="tile-grid mt-20">
        {divisions.map(d => {
          const classCount = school.structure.classes.filter(c => c.divisionId === d.id).length;
          return (
            <button key={d.id} type="button" className="tile-card" onClick={() => onOpen(d)}>
              <span className="tile-card-icon"><i className="fa-solid fa-layer-group" /></span>
              <span className="tile-card-title">{d.name}</span>
              <span className="tile-card-sub">{classCount} ta sinf</span>
            </button>
          );
        })}
        {!divisions.length && (
          <div className="tile-empty">Hali bo'lim yo'q. Yuqoridan qo'shing.</div>
        )}
      </div>
    </>
  );
}
