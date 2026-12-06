import { useState } from 'react';
import { Card, PageHeader, SearchInput, Field, Button } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';
import { normalizePhone } from '../utils.js';
import { getToken } from '../api.js';

export default function AdminSchoolEdit({ a }) {
  const { openPhotoModal } = useApp();
  const [step, setStep] = useState('schools');
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [selectedGrade, setSelectedGrade] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [structure, setStructure] = useState({ classes: [], students: [] });
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState({});
  const [photos, setPhotos] = useState([]);

  const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));

  async function loadSchoolStructure(schoolId) {
    setLoading(true);
    try {
      const res = await fetch(`/api/schools/${schoolId}/structure`);
      const data = await res.json();
      setStructure(data.structure || { classes: [], students: [] });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function pickSchool(s) {
    setSelectedSchool(s);
    loadSchoolStructure(s.id);
    setStep('grades');
    setSelectedGrade(null);
    setSelectedClass(null);
  }

  function pickGrade(grade) {
    setSelectedGrade(grade);
    setStep('subsections');
  }

  function pickClass(c) {
    setSelectedClass(c);
    setStep('students');
  }

  function back() {
    if (step === 'students') { setStep('subsections'); setSelectedClass(null); }
    else if (step === 'subsections') { setStep('grades'); setSelectedGrade(null); }
    else { setStep('schools'); setSelectedSchool(null); setStructure({ classes: [], students: [] }); }
  }

  function startEdit(s) {
    setEditingStudent(s);
    setForm({
      firstName: s.firstName || '',
      lastName: s.lastName || '',
      age: String(s.age || ''),
      parentName: s.parentName || '',
      parentPhone: s.parentPhone || ''
    });
    setPhotos(Array.isArray(s.photos) ? [...s.photos] : []);
  }

  async function saveStudent() {
    const fn = form.firstName.trim();
    const ln = form.lastName.trim();
    const ag = parseInt(form.age, 10);
    const pn = form.parentName.trim();
    let pp = form.parentPhone.trim();
    if (!fn || !ln || !ag || !pn || !pp) { alert('Barcha maydonlarni to\'ldiring!'); return; }
    if (ag < 1 || ag > 25) { alert('Yosh noto\'g\'ri!'); return; }
    pp = normalizePhone(pp);

    try {
      const res = await fetch(`/api/school/students/${editingStudent.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {})
        },
        body: JSON.stringify({
          firstName: fn, lastName: ln, age: ag,
          parentName: pn, parentPhone: pp,
          photos
        })
      });
      if (res.ok) {
        alert('Saqlandi!');
        loadSchoolStructure(selectedSchool.id);
        setEditingStudent(null);
        setForm({});
        setPhotos([]);
      }
    } catch (e) {
      alert('Xatolik!');
    }
  }

  const classes = structure.classes.filter(c => !selectedGrade || c.grade === selectedGrade);
  const students = structure.students.filter(s => !selectedClass || s.classId === selectedClass.id);

  const filteredStudents = students.filter(s => {
    const q = searchQuery.toLowerCase();
    return (
      (s.firstName || '').toLowerCase().includes(q) ||
      (s.lastName || '').toLowerCase().includes(q)
    );
  });

  if (editingStudent) {
    return (
      <Card title={`${editingStudent.firstName} ${editingStudent.lastName} — Tahrirlash`}>
        <div className="form-grid">
          <Field label="Ism">
            <input className="input" value={form.firstName}
              onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} />
          </Field>
          <Field label="Familiya">
            <input className="input" value={form.lastName}
              onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} />
          </Field>
          <Field label="Yoshi">
            <input className="input" type="number" min="1" max="25" value={form.age}
              onChange={e => setForm(f => ({ ...f, age: e.target.value }))} />
          </Field>
          <Field label="Ota-ona ismi">
            <input className="input" value={form.parentName}
              onChange={e => setForm(f => ({ ...f, parentName: e.target.value }))} />
          </Field>
          <Field label="Ota-ona telefoni">
            <input className="input" value={form.parentPhone}
              placeholder="+998 XX XXX XX XX"
              onFocus={e => { if (!e.target.value.trim()) setForm(f => ({ ...f, parentPhone: '+998' })); }}
              onChange={e => {
                let v = e.target.value;
                if (!v.startsWith('+998')) v = '+998' + v.replace(/[^\d]/g, '');
                setForm(f => ({ ...f, parentPhone: v }));
              }} />
          </Field>
        </div>
        <div className="row mt-16">
          <Button icon="fa-solid fa-floppy-disk" onClick={saveStudent}>Saqlash</Button>
          <Button variant="ghost" onClick={() => setEditingStudent(null)}>Bekor</Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title={step === 'schools' ? 'Maktablar' : selectedSchool?.displayName || 'Maktab'}
        subtitle={step === 'schools'
          ? 'Tumandagi maktablarni tanlang'
          : [selectedGrade ? `${selectedGrade}-sinf` : null, selectedClass?.name].filter(Boolean).join(' → ')}
        actions={step !== 'schools' && (
          <button className="btn btn-ghost" onClick={back}>
            <i className="fa-solid fa-arrow-left" /> Orqaga
          </button>
        )}
      />

      {loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : step === 'schools' ? (
        <div className="tile-grid">
          {a.schools.map(s => (
            <button key={s.id} type="button" className="tile-card" onClick={() => pickSchool(s)}>
              <span className="tile-card-icon"><i className="fa-solid fa-school" /></span>
              <span className="tile-card-title">{s.displayName}</span>
              <span className="tile-card-sub">{s.type === 'xususiy' ? 'Xususiy' : 'Davlat'}</span>
            </button>
          ))}
        </div>
      ) : step === 'grades' ? (
        <div className="tile-grid">
          {GRADES.map(grade => {
            const subsections = classes.filter(c => c.grade === grade);
            const studentCount = classes
              .filter(c => c.grade === grade)
              .reduce((sum, c) => sum + structure.students.filter(s => s.classId === c.id).length, 0);
            return (
              <button key={grade} type="button" className="tile-card" onClick={() => pickGrade(grade)}>
                <span className="tile-card-icon"><i className="fa-solid fa-graduation-cap" /></span>
                <span className="tile-card-title">{grade}-sinf</span>
                <span className="tile-card-sub">{subsections.length} ta guruh</span>
                <span className="tile-card-sub">{studentCount} ta o'quvchi</span>
              </button>
            );
          })}
        </div>
      ) : step === 'subsections' ? (
        <div className="tile-grid">
          {classes.map(c => {
            const count = structure.students.filter(s => s.classId === c.id).length;
            return (
              <button key={c.id} type="button" className="tile-card" onClick={() => pickClass(c)}>
                <span className="tile-card-icon"><i className="fa-solid fa-users" /></span>
                <span className="tile-card-title">{c.name}</span>
                <span className="tile-card-sub">{count} ta o'quvchi</span>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <Card icon="fa-solid fa-magnifying-glass">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Ism yoki familiya bo'yicha qidirish..."
            />
          </Card>
          <div className="tile-grid mt-20">
            {filteredStudents.map(s => {
              const sPhotos = Array.isArray(s.photos) ? s.photos : [];
              return (
                <button key={s.id} type="button" className="tile-card tile-card-sm" onClick={() => startEdit(s)}>
                  {sPhotos.length > 0 && (
                    <img src={sPhotos[0]} alt="" style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }} />
                  )}
                  <span className="tile-card-title">{s.firstName} {s.lastName}</span>
                  <span className="tile-card-sub">{s.age} yosh</span>
                  <span className="tile-card-sub">{s.parentName} · {s.parentPhone}</span>
                </button>
              );
            })}
            {!filteredStudents.length && <div className="tile-empty">O'quvchilar yo'q.</div>}
          </div>
        </>
      )}
    </>
  );
}
