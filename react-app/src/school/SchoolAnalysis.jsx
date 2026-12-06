import { useMemo } from 'react';
import { Card, Stat } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';

export default function SchoolAnalysis({ school }) {
  const { openPhotoModal } = useApp();

  // Sinf bo'yicha statistika
  const classStats = useMemo(() => {
    const map = new Map();
    (school.structure.students || []).forEach(student => {
      if (!student.classId) return;
      if (!map.has(student.classId)) {
        map.set(student.classId, {
          id: student.classId,
          name: student.className || '',
          subsection: student.subsection || '',
          total: 0,
          caught: 0
        });
      }
      const stat = map.get(student.classId);
      stat.total++;
      if (student.inspectorUpdatedAt) {
        stat.caught++;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.caught - a.caught);
  }, [school.structure.students]);

  // Ushlangan o'quvchilar
  const caughtStudents = useMemo(() => {
    return (school.structure.students || []).filter(s => s.inspectorUpdatedAt);
  }, [school.structure.students]);

  const totalStudents = school.structure.students.length;
  const totalCaught = caughtStudents.length;
  const topClass = classStats.length > 0 ? classStats[0] : null;

  return (
    <>
      <div className="grid grid-4">
        <Stat filled label="Jami o'quvchilar" value={totalStudents} icon="fa-solid fa-user-graduate" />
        <Stat label="Ushlangan o'quvchilar" value={totalCaught} icon="fa-solid fa-exclamation-triangle" />
        <Stat label="Ushlangan foizi" value={`${totalStudents > 0 ? Math.round((totalCaught / totalStudents) * 100) : 0}%`} icon="fa-solid fa-percent" />
        <Stat label="Eng ko'p ushlangan sinf" value={topClass ? topClass.name : '—'} icon="fa-solid fa-door-open" />
      </div>

      <Card title="Sinflar bo'yicha statistika" icon="fa-solid fa-chart-bar" count={`${classStats.length} ta sinf`}>
        {classStats.length === 0 ? (
          <div className="empty">Ma'lumot yo'q</div>
        ) : (
          <div className="tile-grid mt-20">
            {classStats.map(cls => (
              <div key={cls.id} className="tile-card" style={{ cursor: 'default' }}>
                <span className="tile-card-icon"><i className="fa-solid fa-door-open" /></span>
                <span className="tile-card-title">{cls.name}</span>
                {cls.subsection && <span className="tile-card-sub">Guruh: {cls.subsection}</span>}
                <span className="tile-card-sub">
                  <b style={{ color: 'var(--green)' }}>{cls.total}</b> ta o'quvchi
                </span>
                <span className="tile-card-sub">
                  <b style={{ color: cls.caught > 0 ? 'var(--danger)' : 'var(--text3)' }}>{cls.caught}</b> ta ushlangan
                </span>
                {cls.total > 0 && (
                  <span className="tile-card-sub">
                    Foiz: <b>{Math.round((cls.caught / cls.total) * 100)}%</b>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title={`Ushlangan o'quvchilar (${caughtStudents.length})`} icon="fa-solid fa-user-graduate" count={caughtStudents.length}>
        {caughtStudents.length === 0 ? (
          <div className="empty">Ushlangan o'quvchi yo'q</div>
        ) : (
          <div className="tile-grid mt-20">
            {caughtStudents.map(student => {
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
                  <span className="tile-card-sub">{student.className}</span>
                  {student.inspectorName && (
                    <span className="tile-card-sub">
                      <i className="fa-solid fa-user-shield" /> {student.inspectorName}
                    </span>
                  )}
                  {student.caughtLocation && (
                    <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                      <i className="fa-solid fa-location-dot" /> {student.caughtLocation}
                    </span>
                  )}
                  <span className="tile-card-sub" style={{ color: 'var(--danger)' }}>
                    <i className="fa-solid fa-exclamation-triangle" /> Ushlangan
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}
