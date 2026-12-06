import { useCallback, useEffect, useState } from 'react';
import { apiFetch, getToken } from '../api.js';
import { calcStats } from '../utils.js';

const EMPTY = { total: 0, schools: 0, activeSchools: 0, mahallas: 0, workers: 0, avgAge: 0 };

export function useSchoolStats(session, { date, dateFrom, dateTo, viewMode } = {}) {
  const [stats, setStats] = useState(EMPTY);
  const [records, setRecords] = useState([]);
  const [trend, setTrend] = useState([]);
  const [schoolsList, setSchoolsList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session || !getToken()) {
      setStats(EMPTY);
      setRecords([]);
      setTrend([]);
      setSchoolsList([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (viewMode === 'range' && dateFrom && dateTo) {
        params.set('dateFrom', dateFrom);
        params.set('dateTo', dateTo);
      } else if (viewMode !== 'all' && date) {
        params.set('date', date);
      }

      const endDate = date || dateTo || new Date().toISOString().slice(0, 10);
      const [statsRes, trendRes, schoolsRes] = await Promise.all([
        apiFetch(`/api/school/stats?${params}`),
        apiFetch(`/api/school/trend?endDate=${endDate}&days=14`),
        apiFetch('/api/schools')
      ]);

      setStats(statsRes.stats || EMPTY);
      setRecords(statsRes.records || []);
      setTrend(trendRes.trend || []);
      setSchoolsList(schoolsRes.schools || []);
    } catch {
      setStats(EMPTY);
      setRecords([]);
      setTrend([]);
      setSchoolsList([]);
    } finally {
      setLoading(false);
    }
  }, [session, date, dateFrom, dateTo, viewMode]);

  useEffect(() => { load(); }, [load]);

  return { stats, records, trend, schoolsList, loading, reload: load };
}

export function mergeStats(schoolStats, checkStats) {
  const s = schoolStats || EMPTY;
  const c = checkStats || calcStats([]);
  if (s.total > 0 || s.schools > 0) return s;
  return c;
}
