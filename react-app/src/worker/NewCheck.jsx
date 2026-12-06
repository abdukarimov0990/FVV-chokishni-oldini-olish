import { PageHeader, Card, Field, Button } from '../ui/index.jsx';
import { fmtDate, getChildFullName } from '../utils.js';

export default function NewCheck({ w, go }) {
  const isEditing = w.editingCheckId !== null;
  const editingCheck = isEditing ? w.getAllWorkerChecks().find(i => String(i.id) === String(w.editingCheckId)) : null;

  async function submit() {
    const ok = await w.addCheck();
    if (ok) go('history');
  }

  return (
    <>
      <PageHeader
        title={isEditing ? 'Qaydni tahrirlash' : 'Yangi qayd'}
        subtitle={isEditing && editingCheck
          ? `${getChildFullName(editingCheck)} • ${fmtDate(editingCheck.date)}`
          : 'Chomilish mumkin bo\'lmagan joydagi bolani qayd qiling'}
        actions={!isEditing && (
          <Button variant="ghost" size="sm" onClick={() => go('dashboard')}>Boshqaruvga qaytish</Button>
        )}
      />

      {isEditing && (
        <Card>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong>Tahrirlash rejimi</strong>
              <div className="cell-muted">{editingCheck ? getChildFullName(editingCheck) : 'Qayd tahrirlanmoqda'}</div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => { w.resetForm(); go('history'); }}>Bekor qilish</Button>
          </div>
        </Card>
      )}

      <Card title="Bola ma'lumotlari" icon="fa-solid fa-person-swimming">
        <div className="form-grid">
          <Field label="Mahalla">
            <input className="input" value={w.mahalla} placeholder="Masalan: Bog'ishamol" onChange={e => w.setMahalla(e.target.value)} />
          </Field>
          <Field label="Ko'cha">
            <input className="input" value={w.street} placeholder="Masalan: Mustaqillik ko'chasi" onChange={e => w.setStreet(e.target.value)} />
          </Field>
          <Field label="Ism">
            <input className="input" value={w.firstName} placeholder="Masalan: Jasur" onChange={e => w.setFirstName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
          </Field>
          <Field label="Familiya">
            <input className="input" value={w.lastName} placeholder="Masalan: Aliyev" onChange={e => w.setLastName(e.target.value)} />
          </Field>
          <Field label="Yosh">
            <input className="input" type="number" min="1" max="25" value={w.age} placeholder="Masalan: 12" onChange={e => w.setAge(e.target.value)} />
          </Field>
          <Field label="Maktab">
            <input className="input" value={w.school} placeholder="Masalan: 15-sonli maktab" onChange={e => w.setSchool(e.target.value)} />
          </Field>
          <Field label="Sinf">
            <input className="input" value={w.schoolClass} placeholder="Masalan: 7-A" onChange={e => w.setSchoolClass(e.target.value)} />
          </Field>
        </div>

        <div className="mt-16">
          <Field label="Rasm">
            <label className="btn btn-ghost" style={{ width: 'fit-content' }}>
              <i className="fa-solid fa-camera" />
              {w.pendingPhotos.length ? `${w.pendingPhotos.length} ta rasm tanlandi` : 'Rasm tanlang'}
              <input ref={w.fileInputRef} type="file" accept="image/*" multiple onChange={w.previewPhoto} style={{ display: 'none' }} />
            </label>
          </Field>
          {w.pendingPhotos.length > 0 && (
            <>
              <div className="detail-photos" style={{ marginTop: 12 }}>
                {w.pendingPhotos.map((src, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={src} alt="" onClick={() => w.openPhotoModal(w.pendingPhotos, i)} />
                    <button type="button" className="drawer-close" style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, fontSize: 12 }}
                      onClick={() => w.removePhoto(i)}><i className="fa-solid fa-xmark" /></button>
                  </div>
                ))}
              </div>
              <Button variant="ghost" size="sm" className="mt-16" icon="fa-solid fa-xmark" onClick={() => w.removePhoto()}>Rasmlarni tozalash</Button>
            </>
          )}
        </div>

        <div className="row mt-20">
          <Button disabled={w.saving} icon={isEditing ? 'fa-solid fa-pen-to-square' : 'fa-solid fa-clipboard-check'} onClick={submit}>
            {w.saving ? 'Saqlanmoqda...' : (isEditing ? 'Tahrirni saqlash' : 'Qayd qil')}
          </Button>
          {isEditing && <Button variant="ghost" onClick={() => { w.resetForm(); go('history'); }}>Bekor qilish</Button>}
        </div>
      </Card>
    </>
  );
}
