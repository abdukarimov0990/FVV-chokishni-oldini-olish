import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { apiFetch, getToken } from '../api.js';
import { load, save } from '../utils.js';

function structureKey(schoolId) {
  return `school_structure_${schoolId}`;
}

function schoolsKey() {
  return 'schools_local';
}

function normalizeStructure(input) {
  const classes = Array.isArray(input?.classes) ? input.classes : [];
  const normalizedClasses = classes.map(item => {
    const name = String(item.name || '').trim();
    const match = name.match(/^(\d{1,2})(?:\s*-\s*|\s+)?([A-Za-z]+)?/);
    const grade = String(item.grade ?? match?.[1] ?? '').trim();
    const subsection = String(item.subsection ?? match?.[2] ?? '').trim();
    return { ...item, name, grade, subsection };
  });
  const classMap = new Map(normalizedClasses.map(item => [item.id, item]));
  const students = Array.isArray(input?.students) ? input.students : [];
  const normalizedStudents = students.map(student => {
    const klass = classMap.get(student.classId);
    return {
      ...student,
      className: student.className || klass?.name || '',
      subsection: student.subsection ?? klass?.subsection ?? ''
    };
  });
  return { classes: normalizedClasses, students: normalizedStudents };
}

export function useSchool() {
  const { session } = useApp();
  const schoolId = session.schoolId;
  const [structure, setStructure] = useState({ classes: [], students: [] });
  const [loading, setLoading] = useState(true);

  const loadStructure = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      if (getToken()) {
        const res = await apiFetch(`/api/schools/${schoolId}/structure`);
        setStructure(normalizeStructure(res.structure));
      } else {
        setStructure(normalizeStructure(load(structureKey(schoolId), { classes: [], students: [] })));
      }
    } catch {
      setStructure(normalizeStructure(load(structureKey(schoolId), { classes: [], students: [] })));
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => { loadStructure(); }, [loadStructure]);

  const persist = useCallback(async (next) => {
    if (getToken()) {
      try {
        await apiFetch('/api/school/structure', { method: 'PUT', body: JSON.stringify(next) });
      } catch (err) {
        save(structureKey(schoolId), next);
        throw err;
      }
    } else {
      save(structureKey(schoolId), next);
    }
    setStructure(next);
  }, [schoolId]);


  const addClass = useCallback(async (grade, subsection) => {
    const trimmedGrade = String(grade || '').trim();
    const trimmedSubsection = String(subsection || '').trim();
    if (!trimmedGrade) return;
    const className = trimmedSubsection ? `${trimmedGrade}-${trimmedSubsection}` : trimmedGrade;
    const exists = structure.classes.find(item =>
      String(item.name || '').toLowerCase() === className.toLowerCase()
    );
    if (exists) return exists;
    const klass = { id: crypto.randomUUID(), grade: trimmedGrade, subsection: trimmedSubsection, name: className };
    await persist({ ...structure, classes: [...structure.classes, klass] });
    return klass;
  }, [structure, persist]);

  const addStudent = useCallback(async (classId, data) => {
    const klass = structure.classes.find(c => c.id === classId);
    const student = {
      id: crypto.randomUUID(),
      classId,
      className: klass?.name || '',
      subsection: klass?.subsection || '',
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      age: Number(data.age),
      parentName: data.parentName.trim(),
      parentPhone: data.parentPhone.trim(),
      photos: data.photos || [],
      inspectorUpdatedAt: data.inspectorUpdatedAt || null,
      inspectorId: data.inspectorId || null,
      inspectorName: data.inspectorName || null,
      caughtLocation: data.caughtLocation || null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await persist({ ...structure, students: [...structure.students, student] });
    return student;
  }, [structure, persist]);

  const updateStudent = useCallback(async (studentId, data) => {
    const students = structure.students.map(item =>
      item.id === studentId ? { ...item, ...data, updatedAt: Date.now() } : item
    );
    await persist({ ...structure, students });
  }, [structure, persist]);

  const removeStudent = useCallback(async (studentId) => {
    await persist({
      ...structure,
      students: structure.students.filter(item => item.id !== studentId)
    });
  }, [structure, persist]);

  return {
    session,
    schoolId,
    schoolName: session.schoolName || session.name,
    structure,
    loading,
    reload: loadStructure,
    addClass,
    addStudent,
    updateStudent,
    removeStudent
  };
}

export async function registerSchool(payload) {
  return apiFetch('/api/schools/register', { method: 'POST', body: JSON.stringify(payload) });
}

export function saveLocalSchool(school) {
  const all = load(schoolsKey(), []);
  if (!all.some(item => item.id === school.id)) {
    save(schoolsKey(), [...all, school]);
  }
}

export function findLocalSchool(district, username, password) {
  const all = load(schoolsKey(), []);
  const u = String(username || '').trim().toLowerCase();
  const p = String(password || '').trim();
  return all.find(item =>
    item.district === district &&
    String(item.username).toLowerCase() === u &&
    item.password === p
  ) || null;
}
