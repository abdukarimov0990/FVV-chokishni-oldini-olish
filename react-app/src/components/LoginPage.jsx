import { useState } from 'react';
import { DISTRICTS } from '../constants.js';
import { load } from '../utils.js';
import { useApp } from '../AppContext.jsx';
import { Button, Field } from '../ui/index.jsx';
import { registerSchool, saveLocalSchool } from '../school/useSchool.js';

export default function LoginPage() {
  const { doLogin } = useApp();
  const [mode, setMode] = useState('fvv'); // 'fvv' | 'browser'
  const [view, setView] = useState('login'); // 'login' | 'register'
  const [district, setDistrict] = useState(load('last_district', null) || 'andijon-shahar');
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');

  // Registration fields
  const [schoolType, setSchoolType] = useState('davlat');
  const [schoolNumber, setSchoolNumber] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regPass2, setRegPass2] = useState('');

  function showError(msg) { setError(msg); setTimeout(() => setError(''), 4000); }

  async function handleLogin() {
    if (!user.trim() || !pass.trim()) { showError('Login va parolni kiriting!'); return; }
    try { await doLogin(district, user, pass); }
    catch (err) { setPass(''); showError(err.message || "Noto'g'ri login yoki parol!"); }
  }

  async function handleRegister() {
    if (!regUser.trim() || !regPass.trim()) { showError('Login va parolni kiriting!'); return; }
    if (regPass !== regPass2) { showError('Parollar mos kelmadi!'); return; }
    if (schoolType === 'davlat' && !schoolNumber.trim()) { showError('Maktab raqamini kiriting!'); return; }
    if (schoolType === 'xususiy' && !schoolName.trim()) { showError('Maktab nomini kiriting!'); return; }

    const payload = {
      district,
      type: schoolType,
      schoolNumber: schoolType === 'davlat' ? schoolNumber.trim() : '',
      schoolName: schoolType === 'xususiy' ? schoolName.trim() : '',
      username: regUser.trim().toLowerCase(),
      password: regPass.trim()
    };

    const displayName = schoolType === 'davlat' ? `${schoolNumber}-maktab` : schoolName;
    const school = {
      id: crypto.randomUUID(),
      district,
      displayName,
      username: payload.username,
      password: payload.password,
      type: schoolType
    };

    try {
      const res = await registerSchool(payload);
      school.id = res.school?.id || school.id;
      school.displayName = res.school?.displayName || displayName;
    } catch {
      // Server ishlamayapti — offline rejimda davom etamiz
    }

    saveLocalSchool(school);
    setUser(payload.username);
    setPass(payload.password);
    setView('login');
    setError('');
    alert('Ro\'yxatdan o\'tdingiz! Endi kirishingiz mumkin.');
  }

  function quick(type) {
    if (type === 'worker') { setUser('ishchi1'); setPass('122333'); }
    else if (type === 'master') { setUser('master'); setPass('Master_2012'); }
    else { setUser('admin'); setPass('111223'); }
  }

  const districtOptions = DISTRICTS.filter(d => d.scope === 'district');

  return (
    <div className="auth">
      <div className="auth-brand">
        <div className="auth-brand-top">
          <div className="auth-brand-badge"><i className="fa-solid fa-shield-halved" /></div>
          <div>
            <b>FVV Andijon</b>
            <span>Cho'milishni oldini olish tizimi</span>
          </div>
        </div>

        <div className="auth-hero">
          <h2>Cho'milish xavfsizligi nazorati — bir tizimda.</h2>
          <p>
            Inspektorlar, tumanlar va viloyat bo'yicha chomilish mumkin bo'lmagan
            joylardagi bolalar haqidagi ma'lumotlarni real vaqtda qayd eting va tahlil qiling.
          </p>
          <ul className="auth-features">
            <li><i className="fa-solid fa-chart-line" /> Jonli statistika va vizual hisobotlar</li>
            <li><i className="fa-solid fa-person-swimming" /> Bolalar va joylar monitoringi</li>
            <li><i className="fa-solid fa-school" /> Maktablar ma'lumotlar bazasi (BROWSER)</li>
          </ul>
        </div>

        <div className="auth-brand-foot">Andijon shahar FVV © 2026</div>
      </div>

      <div className="auth-main">
        <div className="auth-form">
          <div className="auth-mode-tabs">
            <button type="button" className={mode === 'fvv' ? 'active' : ''} onClick={() => { setMode('fvv'); setView('login'); setError(''); }}>
              FVV
            </button>
            <button type="button" className={mode === 'browser' ? 'active' : ''} onClick={() => { setMode('browser'); setView('login'); setError(''); setUser(''); setPass(''); }}>
              BROWSER
            </button>
          </div>

          <div className="login-badge">
            <i className={mode === 'browser' ? 'fa-solid fa-school' : 'fa-solid fa-right-to-bracket'} />
          </div>
          <h1>
            {mode === 'browser'
              ? (view === 'register' ? <>Maktab <span>ro'yxati</span></> : <>Maktabga <span>kirish</span></>)
              : <>Tizimga <span>kirish</span></>}
          </h1>
          <p className="login-sub">
            {mode === 'browser'
              ? (view === 'register' ? 'Maktabingizni ro\'yxatdan o\'tkazing' : 'Maktab login va parolini kiriting')
              : 'Hisob ma\'lumotlaringizni kiriting'}
          </p>

          {mode === 'fvv' && (
            <div className="login-form">
              <Field label="Tuman">
                <div className="input-icon">
                  <i className="fa-solid fa-location-dot" />
                  <select className="input" style={{ paddingLeft: 42 }} value={district} onChange={e => setDistrict(e.target.value)}>
                    {DISTRICTS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </Field>
              <Field label="Foydalanuvchi">
                <div className="input-icon">
                  <i className="fa-solid fa-user" />
                  <input className="input" value={user} placeholder="Foydalanuvchi nomi" autoComplete="off"
                    onChange={e => setUser(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') document.getElementById('loginPass')?.focus(); }} />
                </div>
              </Field>
              <Field label="Parol">
                <div className="input-icon">
                  <i className="fa-solid fa-lock" />
                  <input id="loginPass" className="input" type="password" value={pass} placeholder="Parol"
                    onChange={e => setPass(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleLogin(); }} />
                </div>
              </Field>

              {error && <div className="login-error">{error}</div>}

              <div className="login-quick">
                <Button variant="ghost" size="sm" onClick={() => quick('admin')}>Admin</Button>
                <Button variant="ghost" size="sm" onClick={() => quick('worker')}>Inspektor</Button>
                <Button variant="ghost" size="sm" onClick={() => quick('master')}>Master</Button>
              </div>

              <Button block icon="fa-solid fa-arrow-right-to-bracket" onClick={handleLogin}>Kirish</Button>
              <div className="login-hint">Admin: admin / 111223 &nbsp;•&nbsp; Inspektor: ishchi1..8 / 122333 &nbsp;•&nbsp; Master: master / Master_2012</div>
            </div>
          )}

          {mode === 'browser' && view === 'login' && (
            <div className="login-form">
              <Field label="Tuman">
                <div className="input-icon">
                  <i className="fa-solid fa-location-dot" />
                  <select className="input" style={{ paddingLeft: 42 }} value={district} onChange={e => setDistrict(e.target.value)}>
                    {districtOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </Field>
              <Field label="Login">
                <div className="input-icon">
                  <i className="fa-solid fa-user" />
                  <input className="input" value={user} placeholder="Maktab logini" autoComplete="off"
                    onChange={e => setUser(e.target.value)} />
                </div>
              </Field>
              <Field label="Parol">
                <div className="input-icon">
                  <i className="fa-solid fa-lock" />
                  <input className="input" type="password" value={pass} placeholder="Parol"
                    onChange={e => setPass(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleLogin(); }} />
                </div>
              </Field>

              {error && <div className="login-error">{error}</div>}

              <Button block icon="fa-solid fa-arrow-right-to-bracket" onClick={handleLogin}>Kirish</Button>
              <Button block variant="ghost" icon="fa-solid fa-user-plus" onClick={() => { setView('register'); setError(''); }}>
                Ro'yxatdan o'tish
              </Button>
            </div>
          )}

          {mode === 'browser' && view === 'register' && (
            <div className="login-form">
              <Field label="Tuman">
                <select className="input" value={district} onChange={e => setDistrict(e.target.value)}>
                  {districtOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
              <Field label="Maktab turi">
                <div className="segmented">
                  <button type="button" className={schoolType === 'davlat' ? 'active' : ''} onClick={() => setSchoolType('davlat')}>Davlat</button>
                  <button type="button" className={schoolType === 'xususiy' ? 'active' : ''} onClick={() => setSchoolType('xususiy')}>Xususiy</button>
                </div>
              </Field>
              {schoolType === 'davlat' ? (
                <Field label="Maktab raqami">
                  <input className="input" value={schoolNumber} placeholder="Masalan: 34"
                    onChange={e => setSchoolNumber(e.target.value)} />
                </Field>
              ) : (
                <Field label="Maktab nomi">
                  <input className="input" value={schoolName} placeholder="Maktab nomi"
                    onChange={e => setSchoolName(e.target.value)} />
                </Field>
              )}
              <Field label="Login yarating">
                <input className="input" value={regUser} placeholder="Login" autoComplete="off"
                  onChange={e => setRegUser(e.target.value)} />
              </Field>
              <Field label="Parol yarating">
                <input className="input" type="password" value={regPass} placeholder="Parol"
                  onChange={e => setRegPass(e.target.value)} />
              </Field>
              <Field label="Parolni tasdiqlang">
                <input className="input" type="password" value={regPass2} placeholder="Parolni qayta kiriting"
                  onChange={e => setRegPass2(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleRegister(); }} />
              </Field>

              {error && <div className="login-error">{error}</div>}

              <Button block icon="fa-solid fa-check" onClick={handleRegister}>Ro'yxatdan o'tish</Button>
              <Button block variant="ghost" onClick={() => { setView('login'); setError(''); }}>
                Kirishga qaytish
              </Button>
            </div>
          )}

          <div className="login-foot">Andijon shahar FVV © 2026</div>
        </div>
      </div>
    </div>
  );
}
