import { useApp } from '../AppContext.jsx';
import { Drawer, Button } from '../ui/index.jsx';
import { fmtDate, fmtTime, getChildFullName, getSchoolClass, getCheckPhotos } from '../utils.js';

export default function CheckDetailDrawer({ check, onClose, onEdit }) {
  const { openPhotoModal } = useApp();
  if (!check) return null;

  const photos = getCheckPhotos(check);

  return (
    <Drawer open={!!check} onClose={onClose} title={getChildFullName(check)} subtitle={`${check.mahalla || '-'} • ${check.street || '-'}`}>
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 18 }}>
        {onEdit && <Button variant="ghost" size="sm" icon="fa-solid fa-pen-to-square" onClick={() => onEdit(check)}>Tahrirlash</Button>}
      </div>

      {photos.length > 0 ? (
        <div className="detail-banner" onClick={() => openPhotoModal(photos, 0)}>
          <img src={photos[0]} alt="" />
        </div>
      ) : (
        <div className="note-block" style={{ borderLeftColor: 'var(--line)', color: 'var(--muted)' }}>
          <i className="fa-solid fa-image" style={{ marginRight: 8 }} />Rasm yuklanmagan
        </div>
      )}

      <div className="detail-grid" style={{ marginTop: photos.length ? 0 : 16 }}>
        <Cell k="Ism" v={check.firstName || '—'} />
        <Cell k="Familiya" v={check.lastName || '—'} />
        <Cell k="Yosh" v={check.age ? `${check.age} yosh` : '—'} />
        <Cell k="Maktab" v={check.school || '—'} />
        <Cell k="Sinf" v={getSchoolClass(check)} />
        <Cell k="Sana" v={`${fmtDate(check.date)}${check.time ? ' ' + fmtTime(check.time) : ''}`} />
        <Cell k="Inspektor" v={check.workerName || check.worker} />
        <Cell k="Mahalla" v={check.mahalla || '-'} />
        <Cell k="Ko'cha" v={check.street || '-'} />
      </div>

      {photos.length > 1 && (
        <>
          <div className="section-title" style={{ marginTop: 20 }}>Barcha rasmlar ({photos.length})</div>
          <div className="detail-photos">
            {photos.map((src, i) => (
              <img key={i} src={src} alt="" onClick={() => openPhotoModal(photos, i)} />
            ))}
          </div>
        </>
      )}
    </Drawer>
  );
}

function Cell({ k, v }) {
  return (
    <div className="detail-cell">
      <div className="k">{k}</div>
      <div className="v">{v}</div>
    </div>
  );
}
