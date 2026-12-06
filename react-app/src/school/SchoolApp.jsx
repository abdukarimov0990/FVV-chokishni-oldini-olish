import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import AppLayout from '../layout/AppLayout.jsx';
import { useSchool } from './useSchool.js';
import GradesGrid from './GradesGrid.jsx';
import SubsectionsGrid from './SubsectionsGrid.jsx';
import StudentsView from './StudentsView.jsx';
import HistoryView from './HistoryView.jsx';
import SchoolAnalysis from './SchoolAnalysis.jsx';
import { Button, PageHeader } from '../ui/index.jsx';

const NAV = [
  { key: 'analysis', label: 'Analiz', icon: 'fa-solid fa-chart-pie' },
  { key: 'entry', label: 'Ma\'lumot kiritish', icon: 'fa-solid fa-user-plus' },
  { key: 'history', label: 'Qaydlar tarixi', icon: 'fa-solid fa-clock-rotate-left' }
];

export default function SchoolApp() {
  const { logout } = useApp();
  const school = useSchool();
  const [section, setSection] = useState('analysis');
  const [selectedGrade, setSelectedGrade] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);

  function openGrade(grade) {
    setSelectedGrade(grade);
    setSelectedClass(null);
    setSection('subsections');
  }

  function openClass(c) {
    setSelectedClass(c);
    setSection('students');
  }

  function goBack() {
    if (section === 'students') { setSection('subsections'); setSelectedClass(null); }
    else if (section === 'subsections') { setSection('grades'); setSelectedGrade(null); }
  }

  function navigate(sectionName) {
    setSection(sectionName === 'entry' ? 'grades' : sectionName);
    setSelectedGrade(null);
    setSelectedClass(null);
  }

  return (
    <AppLayout
      brandSub="BROWSER — Maktab paneli"
      navItems={NAV}
      active={section === 'grades' || section === 'subsections' || section === 'students' ? 'entry' : section}
      onNav={navigate}
      userName={school.schoolName}
      onLogout={logout}
    >
      <PageHeader
        title={
          section === 'analysis' ? 'Maktab tahlili'
          : section === 'students' ? `${selectedClass?.name || 'Sinf'} — O'quvchilar`
          : section === 'subsections' ? `${selectedGrade}-sinf — Guruhlar`
          : section === 'grades' ? 'Sinfni tanlang'
          : section === 'history' ? 'Qaydlar tarixi'
          : 'Sinflar'
        }
        subtitle={
          section === 'analysis' ? 'Ushlangan o\'quvchilar bo\'yicha statistika'
          : section === 'students' ? 'O\'quvchilar ro\'yxati'
          : section === 'subsections' ? 'Guruhlar ro\'yxati'
          : section === 'grades' ? '1-11-sinflardan birini tanlang'
          : section === 'history' ? 'Barcha kiritilgan o\'quvchilar'
          : 'Sinfni tanlang'
        }
        actions={(section === 'students' || section === 'subsections') && (
          <Button variant="ghost" icon="fa-solid fa-arrow-left" onClick={goBack}>Orqaga</Button>
        )}
      />

      {school.loading ? (
        <div className="empty">Yuklanmoqda...</div>
      ) : section === 'analysis' ? (
        <SchoolAnalysis school={school} />
      ) : section === 'grades' ? (
        <GradesGrid school={school} onOpen={openGrade} />
      ) : section === 'subsections' ? (
        <SubsectionsGrid school={school} grade={selectedGrade} onOpen={openClass} onBack={goBack} />
      ) : section === 'students' ? (
        <StudentsView school={school} klass={selectedClass} />
      ) : (
        <HistoryView school={school} />
      )}
    </AppLayout>
  );
}
