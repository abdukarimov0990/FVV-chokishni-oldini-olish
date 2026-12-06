import { EmptyState } from '../ui/index.jsx';
import { fmtDate, getChildFullName, getSchoolClass, getCheckPhotos } from '../utils.js';

export default function CheckTable({ checks, onRowClick, showInspector, emptyText = 'Qayd topilmadi' }) {
  if (!checks.length) return <EmptyState icon="fa-solid fa-clipboard">{emptyText}</EmptyState>;

  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Bola</th>
            <th>Mahalla / Ko'cha</th>
            <th>Maktab / Sinf</th>
            {showInspector && <th>Inspektor</th>}
            <th>Sana</th>
            <th className="tbl-num">Yosh</th>
          </tr>
        </thead>
        <tbody>
          {checks.map(c => {
            const photos = getCheckPhotos(c);
            return (
              <tr key={c.id} onClick={() => onRowClick(c)}>
                <td>
                  <div className="cell-flex">
                    {photos[0]
                      ? <img className="thumb-xs" src={photos[0]} alt="" />
                      : <span className="thumb-ph"><i className="fa-solid fa-image" /></span>}
                    <div>
                      <div className="cell-strong">{getChildFullName(c)}</div>
                      <div className="cell-muted">{c.age ? `${c.age} yosh` : '—'}</div>
                    </div>
                  </div>
                </td>
                <td className="cell-muted">{c.mahalla || '-'}<br />{c.street || '-'}</td>
                <td className="cell-muted">{c.school || '-'}<br />{getSchoolClass(c)}</td>
                {showInspector && <td className="cell-muted">{c.workerName || c.worker}</td>}
                <td className="cell-muted tbl-num">{fmtDate(c.date)}</td>
                <td className="tbl-num cell-strong">{c.age || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
