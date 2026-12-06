import { useState } from 'react';
import { Card, PageHeader, SearchInput } from '../ui/index.jsx';

export default function SchoolBrowse({ browse, onOpenSchool, onOpenClass, onOpenStudent, onOpenAdults }) {
  const [step, setStep] = useState('schools');
  const [selectedGrade, setSelectedGrade] = useState(null);
  const [klass, setKlass] = useState(null);

  const { schools, structure, selectedSchool, loading } = browse;

  function pickSchool(s) {
    browse.loadSchoolStructure(s.id);
    setStep('grades');
    setSelectedGrade(null);
    setKlass(null);
  }

  function pickGrade(grade) {
    setSelectedGrade(grade);
    setStep('subsections');
  }

  function pickClass(c) {
    setKlass(c);
    setStep('students');
    onOpenClass?.(c);
  }

  function back() {
    if (step === 'students') { setStep('subsections'); setKlass(null); }
    else if (step === 'subsections') { setStep('grades'); setSelectedGrade(null); }
    else { setStep('schools'); browse.resetNav(); }
  }

  const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));
  const classes = (structure?.classes || []).filter(c => !selectedGrade || c.grade === selectedGrade);
  const students = (structure?.students || []).filter(s => !klass || s.classId === klass.id);

  return (
    <>
      <PageHeader
        title={step === 'schools' ? 'Maktablar' : selectedSchool?.displayName || 'Maktab'}
        subtitle={step === 'schools'
          ? 'Tumandagi maktablarni tanlang'
          : [selectedGrade ? `${selectedGrade}-sinf` : null, klass?.name].filter(Boolean).join(' → ')}
        actions={step !== 'schools' ? (
          <button className="btn btn-ghost" onClick={back}>
            <i className="fa-solid fa-arrow-left" /> Orqaga
          </button>
        ) : (onOpenAdults && (
          <button className="btn btn-primary" onClick={onOpenAdults}>
            <i className="fa-solid fa-person" /> 18 yoshdan baland
          </button>
        ))}
      />

      {loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : step === 'schools' ? (
        <div className="tile-grid">
          {schools.map(s => (
            <button key={s.id} type="button" className="tile-card" onClick={() => pickSchool(s)}>
              <span className="tile-card-icon"><i className="fa-solid fa-school" /></span>
              <span className="tile-card-title">{s.displayName}</span>
              <span className="tile-card-sub">{s.type === 'xususiy' ? 'Xususiy' : 'Davlat'}</span>
            </button>
          ))}
          {!schools.length && <div className="tile-empty">Bu tumanda maktablar yo'q.</div>}
        </div>
      ) : step === 'grades' ? (
        <div className="tile-grid">
          {GRADES.map(grade => {
            const subsections = classes.filter(c => c.grade === grade);
            const studentCount = classes
              .filter(c => c.grade === grade)
              .reduce((sum, c) => sum + (structure?.students || []).filter(s => s.classId === c.id).length, 0);
            const hasCaught = (structure?.students || []).some(s => {
              const klass = classes.find(c => c.id === s.classId);
              return klass?.grade === grade && s.inspectorUpdatedAt;
            });
            return (
              <button key={grade} type="button" className="tile-card" 
                style={{ border: hasCaught ? '2px solid var(--danger)' : undefined }}
                onClick={() => pickGrade(grade)}>
                <span className="tile-card-icon"><i className="fa-solid fa-graduation-cap" /></span>
                <span className="tile-card-title">{grade}-sinf</span>
                <span className="tile-card-sub">{subsections.length} ta guruh</span>
                <span className="tile-card-sub">{studentCount} ta o'quvchi</span>
                {hasCaught && (
                  <span style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>
                    <i className="fa-solid fa-exclamation-triangle" /> Ushlanganlar bor
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : step === 'subsections' ? (
        <div className="tile-grid">
          {classes.map(c => {
            const count = (structure?.students || []).filter(s => s.classId === c.id).length;
            const hasCaught = (structure?.students || []).some(s => s.classId === c.id && s.inspectorUpdatedAt);
            return (
              <button key={c.id} type="button" className="tile-card"
                style={{ border: hasCaught ? '2px solid var(--danger)' : undefined }}
                onClick={() => pickClass(c)}>
                <span className="tile-card-icon"><i className="fa-solid fa-users" /></span>
                <span className="tile-card-title">{c.name}</span>
                <span className="tile-card-sub">{count} ta o'quvchi</span>
                {hasCaught && (
                  <span style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>
                    <i className="fa-solid fa-exclamation-triangle" /> Ushlanganlar bor
                  </span>
                )}
              </button>
            );
          })}
          {!classes.length && <div className="tile-empty">Guruhlar yo'q.</div>}
        </div>
      ) : (
        <Card title={`${klass?.name} — o'quvchilar`} icon="fa-solid fa-user-graduate" count={students.length}>
          <div className="tile-grid">
            {students.map(s => {
              const sPhotos = Array.isArray(s.photos) ? s.photos : [];
              return (
                <button key={s.id} type="button" className="tile-card tile-card-sm"
                  style={{ border: s.inspectorUpdatedAt ? '2px solid var(--danger)' : undefined }}
                  onClick={() => onOpenStudent(s)}>
                  {sPhotos.length > 0 && (
                    <img src={sPhotos[0]} alt="" style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }} />
                  )}
                  <span className="tile-card-title">{s.firstName} {s.lastName}</span>
                  <span className="tile-card-sub">{s.age} yosh</span>
                  <span className="tile-card-sub">{s.parentName} · {s.parentPhone}</span>
                  {s.inspectorUpdatedAt && (
                    <span style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>
                      <i className="fa-solid fa-exclamation-triangle" /> Ushlangan
                    </span>
                  )}
                </button>
              );
            })}
            {!students.length && <div className="tile-empty">O'quvchilar yo'q.</div>}
          </div>
        </Card>
      )}
    </>
  );
}

export function StudentSearchPanel({ browse, onOpenStudent }) {
  return (
    <>
      <PageHeader title="Qidiruv" subtitle="Ism yoki familiya bo'yicha qidiring" />
      <Card icon="fa-solid fa-magnifying-glass">
        <SearchInput
          value={browse.searchQuery}
          onChange={v => browse.searchStudents(v)}
          placeholder="Ism yoki familiya..."
        />
        <div className="tile-grid mt-20">
          {browse.searchResults.map(s => (
            <button key={s.id} type="button" className="tile-card tile-card-sm"
              onClick={() => onOpenStudent(s)}>
              <span className="tile-card-title">{s.firstName} {s.lastName}</span>
              <span className="tile-card-sub">{s.schoolName} · {s.className}</span>
            </button>
          ))}
          {browse.searchQuery && !browse.searchResults.length && (
            <div className="tile-empty">Natija topilmadi.</div>
          )}
        </div>
      </Card>
    </>
  );
}
