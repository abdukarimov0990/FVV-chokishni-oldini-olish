const GRADES = Array.from({ length: 11 }, (_, i) => String(i + 1));

export default function GradesGrid({ school, onOpen }) {
  const classes = school.structure.classes || [];
  
  function getSubsectionsForGrade(grade) {
    return classes.filter(c => String(c.grade) === String(grade));
  }

  return (
    <>
      <div className="tile-grid">
        {GRADES.map(grade => {
          const subsections = getSubsectionsForGrade(grade);
          const studentCount = classes
            .filter(c => String(c.grade) === String(grade))
            .reduce((sum, c) => {
              return sum + (school.structure.students || []).filter(s => s.classId === c.id).length;
            }, 0);
          
          return (
            <button key={grade} type="button" className="tile-card" onClick={() => onOpen(grade)}>
              <span className="tile-card-icon"><i className="fa-solid fa-graduation-cap" /></span>
              <span className="tile-card-title">{grade}-sinf</span>
              <span className="tile-card-sub">{subsections.length} ta guruh</span>
              <span className="tile-card-sub">{studentCount} ta o'quvchi</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
