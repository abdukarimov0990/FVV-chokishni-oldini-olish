import { useState } from 'react';
import { useApp } from '../AppContext.jsx';
import AppLayout from '../layout/AppLayout.jsx';
import { useWorker } from './useWorker.js';
import { useSchoolBrowse } from './useSchoolBrowse.js';
import WorkerDashboard from './WorkerDashboard.jsx';
import WorkerHistory from './WorkerHistory.jsx';
import SchoolBrowse, { StudentSearchPanel } from './SchoolBrowse.jsx';
import StudentDetailDrawer from './StudentDetailDrawer.jsx';
import AdultCaught from './AdultCaught.jsx';

const NAV = [
  { key: 'schools', label: 'Maktablar', icon: 'fa-solid fa-school' },
  { key: 'history', label: 'Qaydlar tarixi', icon: 'fa-solid fa-clock-rotate-left' },
  { key: 'dashboard', label: 'Boshqaruv', icon: 'fa-solid fa-gauge-high' }
];

export default function WorkerApp() {
  const { logout } = useApp();
  const w = useWorker();
  const browse = useSchoolBrowse();
  const [section, setSection] = useState('schools');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adultsOpen, setAdultsOpen] = useState(false);

  function openStudent(student) {
    setSelectedStudent(student);
    setDrawerOpen(true);
  }

  async function saveStudent(id, data) {
    await browse.updateStudent(id, data);
    if (browse.searchQuery) browse.searchStudents(browse.searchQuery);
  }

  return (
    <AppLayout
      brandSub="Inspektor paneli"
      navItems={NAV}
      active={section}
      onNav={setSection}
      userName={w.workerName}
      onLogout={logout}
    >
      {section === 'schools' && (adultsOpen
        ? <AdultCaught onBack={() => setAdultsOpen(false)} />
        : <SchoolBrowse browse={browse} onOpenStudent={openStudent} onOpenAdults={() => setAdultsOpen(true)} />
      )}
      {section === 'history' && <WorkerHistory w={w} />}
      {section === 'dashboard' && <WorkerDashboard w={w} go={() => setSection('schools')} />}

      <StudentDetailDrawer
        student={selectedStudent}
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setSelectedStudent(null); }}
        onSave={saveStudent}
        browse={browse}
      />
    </AppLayout>
  );
}
