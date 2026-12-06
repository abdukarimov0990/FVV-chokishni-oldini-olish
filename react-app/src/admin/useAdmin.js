import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../AppContext.jsx';
import { districtNameById, DISTRICTS } from '../constants.js';
import { todayStr, calcStats } from '../utils.js';
import { apiFetch } from '../api.js';

// Admin/region paneli uchun umumiy holat va ma'lumot selektorlari.
export function useAdmin() {
  const app = useApp();
  const { session, hasToken, checks, getStoredChecksByScope, syncRemoteState } = app;
  const { district, scope } = session;

  const [viewMode, setViewMode] = useState('all'); // date | all | range
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState(todayStr());
  const [schools, setSchools] = useState([]);

  const scopeChecks = useMemo(
    () => getStoredChecksByScope(district, scope),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [checks, district, scope, hasToken]
  );

  const getChecksForDate = (date) =>
    scopeChecks.filter(i => i.date === date).sort((a, b) => (b.time || 0) - (a.time || 0));
  const getLatestDate = () => {
    const dates = scopeChecks.map(i => i.date).filter(Boolean).sort();
    return dates.length ? dates[dates.length - 1] : todayStr();
  };

  useEffect(() => {
    if (hasToken) { syncRemoteState().catch(() => { /* ignore */ }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function loadSchools() {
      try {
        const res = await apiFetch('/api/schools');
        setSchools(res.schools || []);
      } catch (e) {
        console.error(e);
      }
    }
    if (hasToken) loadSchools();
  }, [hasToken]);

  const initRef = useRef(false);
  useEffect(() => {
    if (!initRef.current && scopeChecks.length) {
      initRef.current = true;
      setSelectedDate(getLatestDate());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeChecks]);

  const requestedDate = viewMode === 'all' ? getLatestDate() : (selectedDate || todayStr());

  let viewChecks;
  if (viewMode === 'all') viewChecks = scopeChecks;
  else if (viewMode === 'range') viewChecks = scopeChecks.filter(c => c.date >= startDate && c.date <= endDate);
  else viewChecks = getChecksForDate(requestedDate);

  return {
    scope, district, scopeLabel: scope === 'region' ? 'Andijon viloyati' : districtNameById(district),
    districts: DISTRICTS,
    schools,
    viewMode, setViewMode, selectedDate, setSelectedDate, startDate, setStartDate, endDate, setEndDate,
    scopeChecks, getChecksForDate, getLatestDate, requestedDate, viewChecks,
    getStoredChecksByScope
  };
}

export function calc(checks) {
  return calcStats(checks);
}
