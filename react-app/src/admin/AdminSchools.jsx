import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { apiFetch, getToken } from '../api.js';
import { Card, PageHeader, SearchInput } from '../ui/index.jsx';
import { load } from '../utils.js';

export default function AdminSchools({ a }) {
  const { openPhotoModal } = useApp();
  const [schools, setSchools] = useState([]);
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [section, setSection] = useState('list');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (getToken()) {
        const [schoolsRes, studentsRes] = await Promise.all([
          apiFetch('/api/schools').catch(() => ({ schools: [] })),
          apiFetch('/api/school/students/search?q=').catch(() => ({ students: [] }))
        ]);
        setSchools(schoolsRes.schools || []);
        setStudents(studentsRes.students || []);
      } else {
        const localSchools = load('schools_local', []);
        const filteredSchools = a.scope === 'region' ? localSchools : localSchools.filter(s => s.district === a.district);
        setSchools(filteredSchools);
        const allStudents = [];
        filteredSchools.forEach(school => {
          const st = load(`school_structure_${school.id}`, { classes: [], students: [] });
          (st.students || []).forEach(student => {
            const klass = (st.classes || []).find(c => c.id === student.classId);
            allStudents.push({
              ...student,
              schoolId: school.id,
              schoolName: school.displayName,
              district: school.district,
              className: klass?.name || '',
              subsection: klass?.subsection || ''
            });
          });
        });
        setStudents(allStudents);
      }
    } catch {
      setSchools([]);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [a.scope, a.district]);

  useEffect(() => { loadData(); }, [loadData]);

  const schoolStats = useMemo(() => {
    const map = new Map();
    schools.forEach(school => {
      const schoolStudents = students.filter(s => s.schoolId === school.id);
      const caughtStudents = schoolStudents.filter(s => s.inspectorUpdatedAt);
      map.set(school.id, {
        ...school,
        studentCount: schoolStudents.length,
        caughtCount: caughtStudents.length,
        students: schoolStudents
      });
    });
    // Reyting: eng KAM ushlangan maktab 1-o'rinda (o'sish tartibida)
    return Array.from(map.values())
      .sort((a, b) => a.caughtCount - b.caughtCount || (a.displayName || '').localeCompare(b.displayName || ''))
      .map((s, i) => ({ ...s, rank: i + 1 }));
  }, [schools, students]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schoolStats;
    return schoolStats.filter(s =>
      (s.displayName || '').toLowerCase().includes(q)
    );
  }, [schoolStats, query]);

  const totalStudents = students.length;

  function openSchool(school) {
    setSelectedSchool(school);
    setSection('detail');
  }

  function openClass(cls) {
    setSelectedClass(cls);
    setSection('students');
  }

  function goBack() {
    if (section === 'students') {
      setSelectedClass(null);
      setSection('detail');
    } else if (section === 'detail') {
      setSelectedSchool(null);
      setSection('list');
    }
  }

  // Get classes for selected school
  const schoolClasses = useMemo(() => {
    if (!selectedSchool) return [];
    const schoolStudents = students.filter(s => s.schoolId === selectedSchool.id);
    const classMap = new Map();
    schoolStudents.forEach(student => {
      const classId = student.classId;
      if (!classMap.has(classId)) {
        classMap.set(classId, {
          id: classId,
          name: student.className || '',
          subsection: student.subsection || '',
          students: [],
          caughtCount: 0
        });
      }
      const cls = classMap.get(classId);
      cls.students.push(student);
      if (student.inspectorUpdatedAt) {
        cls.caughtCount++;
      }
    });
    return Array.from(classMap.values());
  }, [selectedSchool, students]);

  // Get students for selected class
  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    return students.filter(s => s.classId === selectedClass.id && s.schoolId === selectedSchool?.id);
  }, [selectedClass, selectedSchool, students]);

  return (
    <>
      {section === 'list' ? (
        <>
          <PageHeader
            title="Maktablar ma'lumoti"
            subtitle={`${filteredSchools.length} ta maktab • ${totalStudents} ta o'quvchi • ${students.filter(s => s.inspectorUpdatedAt).length} ta ushlangan`}
          />

          <Card icon="fa-solid fa-school" title="Maktablar reytingi" count={`${filteredSchools.length} ta`}>
            <SearchInput value={query} onChange={setQuery} placeholder="Maktab nomi bo'yicha qidirish..." />
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
              Reyting: eng kam ushlangan maktab 1-o'rinda.
            </div>
            {loading ? (
              <div className="empty mt-20">Yuklanmoqda...</div>
            ) : (
              <div className="tile-grid mt-20">
                {filteredSchools.map(s => (
                  <div key={s.id} className="tile-card" style={{ cursor: 'pointer', position: 'relative' }} onClick={() => openSchool(s)}>
                    <span style={{ position: 'absolute', top: 8, left: 10, fontWeight: 700, fontSize: 13, color: 'var(--navy, #1e3a5f)' }}>#{s.rank}</span>
                    <span className="tile-card-icon"><i className="fa-solid fa-school" /></span>
                    <span className="tile-card-title">{s.displayName || s.username}</span>
                    <span className="tile-card-sub">
                      <b style={{ color: s.studentCount > 0 ? 'var(--green)' : 'var(--text3)' }}>
                        {s.studentCount}
                      </b> ta o'quvchi
                    </span>
                    <span className="tile-card-sub">
                      <b style={{ color: s.caughtCount > 0 ? 'var(--danger)' : 'var(--text3)' }}>
                        {s.caughtCount}
                      </b> ta ushlangan
                    </span>
                    <span className="tile-card-sub">{s.type === 'xususiy' ? 'Xususiy' : 'Davlat'} maktab</span>
                  </div>
                ))}
                {!filteredSchools.length && (
                  <div className="tile-empty">Maktablar topilmadi.</div>
                )}
              </div>
            )}
          </Card>
        </>
      ) : section === 'detail' ? (
        <>
          <PageHeader
            title={`${selectedSchool?.displayName || 'Maktab'} — Sinflar`}
            subtitle={`${schoolClasses.length} ta sinf • ${selectedSchool?.studentCount || 0} ta o'quvchi • ${selectedSchool?.caughtCount || 0} ta ushlangan`}
            actions={<button className="btn btn-ghost" onClick={goBack}><i className="fa-solid fa-arrow-left" /> Orqaga</button>}
          />
          <Card icon="fa-solid fa-door-open" title="Sinflar ro'yxati" count={`${schoolClasses.length} ta`}>
            {schoolClasses.length === 0 ? (
              <div className="empty">Sinf ma'lumotlari yo'q</div>
            ) : (
              <div className="tile-grid mt-20">
                {schoolClasses.map(cls => (
                  <div key={cls.id} className="tile-card" style={{ cursor: 'pointer' }} onClick={() => openClass(cls)}>
                    <span className="tile-card-icon"><i className="fa-solid fa-door-open" /></span>
                    <span className="tile-card-title">{cls.name}</span>
                    {cls.subsection && <span className="tile-card-sub">Guruh: {cls.subsection}</span>}
                    <span className="tile-card-sub">
                      <b style={{ color: 'var(--green)' }}>{cls.students.length}</b> ta o'quvchi
                    </span>
                    <span className="tile-card-sub">
                      <b style={{ color: cls.caughtCount > 0 ? 'var(--danger)' : 'var(--text3)' }}>{cls.caughtCount}</b> ta ushlangan
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <PageHeader
            title={`${selectedClass?.name || 'Sinf'} — O'quvchilar`}
            subtitle={`${classStudents.length} ta o'quvchi • ${classStudents.filter(s => s.inspectorUpdatedAt).length} ta ushlangan`}
            actions={<button className="btn btn-ghost" onClick={goBack}><i className="fa-solid fa-arrow-left" /> Orqaga</button>}
          />
          <Card icon="fa-solid fa-user-graduate" title="O'quvchilar ro'yxati" count={`${classStudents.length} ta`}>
            {classStudents.length === 0 ? (
              <div className="empty">O'quvchi ma'lumotlari yo'q</div>
            ) : (
              <div className="tile-grid mt-20">
                {classStudents.map(student => {
                  const sPhotos = Array.isArray(student.photos) ? student.photos : [];
                  return (
                    <div key={student.id} className="tile-card" style={{ cursor: 'default' }}>
                      {sPhotos.length > 0 && (
                        <img
                          src={sPhotos[0]}
                          alt=""
                          style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', marginBottom: 6 }}
                          onClick={() => openPhotoModal(sPhotos, 0)}
                        />
                      )}
                      <span className="tile-card-title">{student.firstName} {student.lastName}</span>
                      <span className="tile-card-sub">{student.age} yosh</span>
                      {student.inspectorUpdatedAt && (
                        <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                          <i className="fa-solid fa-exclamation-triangle" /> Ushlangan
                        </span>
                      )}
                      <span className="tile-card-sub">{student.parentName}</span>
                      <span className="tile-card-sub">{student.parentPhone}</span>
                      {student.inspectorName && (
                        <span className="tile-card-sub">
                          <i className="fa-solid fa-user-shield" /> {student.inspectorName}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
