import { Drawer } from '../ui/index.jsx';
import { useApp } from '../AppContext.jsx';

// Ushlangan o'quvchi ma'lumotini "comfort" (chiroyli, o'qish uchun) ko'rsatadigan
// yon drawer — barcha rollarda (inspektor, admin, viloyat) ishlatiladi.
export default function CaughtStudentDrawer({ student, open, onClose }) {
  const { openPhotoModal } = useApp();
  if (!open || !student) return null;

  const photos = Array.isArray(student.photos) ? student.photos : [];
  const ts = student.inspectorUpdatedAt;
  const when = ts ? new Date(ts).toLocaleString('uz-UZ') : '';
  const choralar = Array.isArray(student.choralar) ? student.choralar : [];

  const isAdult = !!student.fullName;
  const rows = [
    ['Turi', isAdult ? '18 yoshdan katta' : ''],
    ['Maktab', student.schoolName],
    ['Sinf', [student.className, student.subsection].filter(Boolean).join(' · ')],
    ['Yoshi', student.age ? `${student.age} yosh` : ''],
    ['Ota-ona', student.parentName],
    ['Telefon', student.parentPhone],
    ['Tuman', student.districtName],
    ['Mahalla', student.mahalla],
    ['Ko\'cha', student.street],
    ['Qayerda ushlangan', [student.caughtLocation, student.caughtPlaceName].filter(Boolean).join(' — ')],
    ['Inspektor', student.inspectorName],
    ['Qayd vaqti', when]
  ].filter(([, v]) => v);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={student.fullName || `${student.firstName || ''} ${student.lastName || ''}`.trim() || 'Qayd'}
      subtitle={student.schoolName || (isAdult ? '18 yoshdan katta' : '')}
    >
      {photos.length > 0 && (
        <div className="detail-photos">
          {photos.map((src, i) => (
            <img key={i} src={src} alt="" onClick={() => openPhotoModal(photos, i)} />
          ))}
        </div>
      )}

      <div className="detail-grid mt-16">
        {rows.map(([k, v]) => (
          <div className="detail-cell" key={k}>
            <span className="k">{k}</span>
            <span className="v">{v}</span>
          </div>
        ))}
      </div>

      {choralar.length > 0 && (
        <div className="mt-20">
          <div className="section-title">Ko'rilgan choralar</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {choralar.map((c, i) => <span key={i} className="badge">{c}</span>)}
          </div>
        </div>
      )}
    </Drawer>
  );
}
