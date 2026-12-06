import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { apiFetch, getToken } from '../api.js';
import { load, save, fileToCompressedBase64 } from '../utils.js';

export function useSchoolBrowse() {
  const { session } = useApp();
  const [schools, setSchools] = useState([]);
  const [structure, setStructure] = useState(null);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const loadSchools = useCallback(async () => {
    setLoading(true);
    try {
      if (getToken()) {
        const res = await apiFetch('/api/schools');
        setSchools(res.schools || []);
      } else {
        const all = load('schools_local', []);
        setSchools(all.filter(s => s.district === session.district));
      }
    } catch {
      setSchools([]);
    } finally {
      setLoading(false);
    }
  }, [session.district]);

  useEffect(() => { loadSchools(); }, [loadSchools]);

  const loadSchoolStructure = useCallback(async (schoolId) => {
    setLoading(true);
    try {
      if (getToken()) {
        const res = await apiFetch(`/api/schools/${schoolId}/structure`);
        setSelectedSchool(res.school);
        setStructure(res.structure);
      } else {
        const school = schools.find(s => s.id === schoolId);
        setSelectedSchool(school);
        setStructure(load(`school_structure_${schoolId}`, { divisions: [], classes: [], students: [] }));
      }
    } catch {
      setStructure({ divisions: [], classes: [], students: [] });
    } finally {
      setLoading(false);
    }
  }, [schools]);

  const searchStudents = useCallback(async (q) => {
    setSearchQuery(q);
    const query = String(q || '').trim();
    if (!query) { setSearchResults([]); return; }
    try {
      if (getToken()) {
        const res = await apiFetch(`/api/school/students/search?q=${encodeURIComponent(query)}`);
        setSearchResults(res.students || []);
      } else {
        const results = [];
        schools.forEach(school => {
          const st = load(`school_structure_${school.id}`, { divisions: [], classes: [], students: [] });
          st.students.forEach(student => {
            const hay = `${student.firstName} ${student.lastName}`.toLowerCase();
            if (hay.includes(query.toLowerCase())) {
              const division = st.divisions.find(d => d.id === student.divisionId);
              const klass = st.classes.find(c => c.id === student.classId);
              results.push({
                ...student,
                schoolId: school.id,
                schoolName: school.displayName,
                divisionName: division?.name || '',
                className: klass?.name || ''
              });
            }
          });
        });
        setSearchResults(results);
      }
    } catch {
      setSearchResults([]);
    }
  }, [schools]);

  const updateStudent = useCallback(async (studentId, data) => {
    // Qayd HAR DOIM backenddagi DB'ga yoziladi. Token bo'lmasa (server bilan
    // ulanish uzilgan / offline login) — localStorage'ga jimgina yozib
    // yubormaymiz, aks holda "saqlandi" ko'rinadi-yu DB'ga tushmaydi.
    if (!getToken()) {
      throw new Error('Serverga ulanmagan. Qayd saqlanmadi — tizimdan chiqib qayta kiring.');
    }
    const res = await apiFetch(`/api/school/students/${studentId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    const updatedStudent = res.student || { id: studentId, ...data };
    setStructure(current => current ? {
      ...current,
      students: (current.students || []).map(student =>
        String(student.id) === String(studentId) ? updatedStudent : student
      )
    } : current);
    return updatedStudent;
  }, []);

  function resetNav() {
    setSelectedSchool(null);
    setStructure(null);
  }

  return {
    session,
    schools,
    structure,
    selectedSchool,
    loading,
    searchResults,
    searchQuery,
    loadSchools,
    loadSchoolStructure,
    searchStudents,
    updateStudent,
    resetNav,
    setSelectedSchool,
    setStructure
  };
}

export async function previewPhotos(files) {
  const list = [];
  for (const f of Array.from(files || [])) {
    list.push(await fileToCompressedBase64(f));
  }
  return list;
}
