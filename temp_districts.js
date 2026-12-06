function renderDistrictsRating2() {
  const el = document.getElementById('districtsRatingGrid2');
  const viewAll = adminViewMode === 'all';
  
  let districts = DISTRICTS.filter(d => d.scope === 'district');
  
  // prepare stats so we can show ranking - each district shows only its own data
  const districtStats = districts.map(district => {
    // Get only this district's checks
    let checks;
    if (viewAll) {
      checks = getStoredChecksByScope(district.id, 'district');
    } else if (adminViewMode === 'range') {
      const allDistrictChecks = getStoredChecksByScope(district.id, 'district');
      checks = allDistrictChecks.filter(check => {
        return check.date >= selectedAdminStartDate && check.date <= selectedAdminEndDate;
      });
    } else {
      checks = getAllChecksForDistrict(district.id, selectedAdminDate || todayStr());
    }
    
    // Only count checks that belong to this district
    checks = checks.filter(check => check.district === district.id);
    
    const done = countResolvedChecks(checks);
    const activeWorkers = new Set(checks.map(c => c.worker)).size;
    const completionRate = checks.length > 0 ? (done / checks.length * 100) : 0;
    const ratingScore = Math.round(completionRate * 0.7 + (activeWorkers * 10) * 0.3);
    
    return { 
      district, 
      checks, 
      done, 
      activeWorkers, 
      completionRate, 
      ratingScore 
    };
  }).sort((a,b) => b.ratingScore - a.ratingScore);

  // Render district cards
  el.innerHTML = districtStats.map((ds, index) => {
    const district = ds.district;
    const checks = ds.checks;
    const done = ds.done;
    const kamchilik = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.faultCount||0), 0);
    const bartaraf = checks.filter(c => c.status === 'kamchilik').reduce((s,c) => s + (c.bartarafCount||0), 0);
    const qolgan = Math.max(0, kamchilik - bartaraf);
    const rank = index + 1;
    const displayDate = viewAll ? 'Barcha' : fmtDate(selectedAdminDate || todayStr());
    
    return `
      <div class="worker-card">
        <div class="worker-card-header">
          <div class="worker-avatar" style="font-size: 28px; font-weight: bold; background: linear-gradient(135deg, var(--primary), var(--accent)); color: white;">${rank}</div>
          <div>
            <div class="worker-card-name">${rank}. ${district.name}</div>
            <div class="worker-card-today">${displayDate} • ${ds.activeWorkers} ta inspektor</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 28px; font-weight: bold; color: var(--primary);">${ds.ratingScore}</div>
            <div style="font-size: 11px; color: var(--text3);">Reyting</div>
          </div>
        </div>
        <div class="worker-card-body">
          <div class="worker-mini-stats">
            <div class="mini-stat done"><div class="msv">${done}</div><div class="msl">Tekshirildi</div></div>
            <div class="mini-stat fault"><div class="msv">${kamchilik}</div><div class="msl">Kamchilik</div></div>
            <div class="mini-stat bartaraf"><div class="msv">${bartaraf}</div><div class="msl">Bartaraf</div></div>
            <div class="mini-stat qolgan"><div class="msv">${qolgan}</div><div class="msl">Qoldi</div></div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg2); border-radius: 6px; margin: 8px 0;">
            <span style="font-size: 12px; color: var(--text2);">Bajarilishi: ${ds.completionRate.toFixed(1)}%</span>
            <span style="font-size: 12px; color: var(--text2);">Jami: ${checks.length} ta</span>
          </div>
        </div>
      </div>`;
    }).join('');
}
