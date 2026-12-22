import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getRoad, cityIdFromEntityId } from '../data/roads';
import { useAppStore } from '../store/AppStore';
import { utilitiesForRoad } from '../data/utilities';
import { historyForRoad } from '../data/history';
import { Panel, Button, RiskBadge, DeptBadge, StatusBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate, lakh } from '../lib/format';
import { daysSince } from '../lib/engine';
import { AlertTriangle } from 'lucide-react';

export default function RoadDetail() {
  const { id } = useParams();
  const road = getRoad(id || '');
  const navigate = useNavigate();
  const { projects, conflicts, cityId, setCityId } = useAppStore();

  // A road link can be reached (e.g. via a stale search result) while a different
  // city is selected — keep the app city-consistent by switching automatically.
  useEffect(() => {
    if (road && cityIdFromEntityId(road.id) !== cityId) {
      setCityId(cityIdFromEntityId(road.id));
    }
  }, [road, cityId, setCityId]);

  if (!road) return <p style={{ color: 'var(--text-dim)' }}>Road not found.</p>;
  if (cityIdFromEntityId(road.id) !== cityId) {
    return <p style={{ color: 'var(--text-dim)' }}>Switching city context…</p>;
  }

  const roadProjects = projects.filter((p) => p.roadId === road.id && p.status !== 'Completed');
  const utilities = utilitiesForRoad(road.id);
  const history = historyForRoad(road.id);
  const conflict = conflicts.find((c) => c.roadId === road.id);
  const sinceResurface = daysSince(road.lastResurfaced);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>{road.name}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{road.zone} · {road.type} · {road.traffic} traffic</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate(`/underground?road=${road.id}`)}>View Underground</Button>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/history?road=${road.id}`)}>View History</Button>
          <Button size="sm" onClick={() => navigate(`/simulator?road=${road.id}`)}>Simulate Excavation</Button>
        </div>
      </div>

      <div className="rounded-[4px] p-3 text-[11.5px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-faint)' }}>DEMO RECORD — road attributes, utility inventory, history and project offsets are generated examples. Confirm all locations and depths with verified GIS and field-locate records before operational use.</div>

      {sinceResurface >= 0 && sinceResurface < 90 && (
        <div className="p-3.5 flex items-center gap-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--risk-moderate)' }}>
          <AlertTriangle size={18} style={{ color: 'var(--risk-moderate)', flexShrink: 0 }} />
          <div className="text-[12.5px]" style={{ color: 'var(--text)' }}>
            <strong>Road recently restored</strong> — resurfaced {fmtDate(road.lastResurfaced)} ({sinceResurface} days ago). Review planned utility works before approving new excavation.
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Panel title="Infrastructure Profile">
          <div className="space-y-2 text-[12.5px]">
            <Row label="Length" value={`${road.lengthKm} km`} />
            <Row label="Last resurfaced" value={fmtDate(road.lastResurfaced)} />
            <Row label="Excavations (14mo)" value={String(history.filter((h) => { const age = daysSince(h.date); return age >= 0 && age <= 425; }).length)} />
            <Row label="Active projects" value={String(roadProjects.length)} />
            <div className="flex items-center justify-between pt-1">
              <span style={{ color: 'var(--text-faint)' }}>Risk</span>
              <RiskBadge risk={conflict?.risk ?? 'LOW'} />
            </div>
          </div>
        </Panel>

        <Panel title="Generated Demo Utility Inventory" className="col-span-2">
          <div className="grid grid-cols-2 gap-2">
            {utilities.map((u) => (
              <div key={u.id} className="p-2.5 rounded-[4px] text-[12px] flex items-center justify-between" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)' }}>
                <DeptBadge dept={u.department} color={UTIL_HEX[u.department]} />
                <span style={{ color: 'var(--text-dim)' }}>demo {u.depthM}m · {u.condition}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {conflict && (
        <Panel title="Active Conflict" right={<RiskBadge risk={conflict.risk} />}>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex gap-1.5 mb-2">{conflict.departments.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}</div>
              <p className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>{conflict.projects.length} overlapping projects · potential saving {lakh(conflict.savingsLakh)}</p>
            </div>
            <Button size="sm" onClick={() => navigate(`/conflicts?focus=${conflict.id}`)}>Open Conflict Center</Button>
          </div>
        </Panel>
      )}

      <Panel title="Projects on this road">
        <table className="w-full text-[12.5px]">
          <thead>
            <tr style={{ color: 'var(--text-faint)' }} className="text-left">
              <th className="pb-2 font-normal">Department</th>
              <th className="pb-2 font-normal">Purpose</th>
              <th className="pb-2 font-normal">Window</th>
              <th className="pb-2 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {roadProjects.map((p) => (
              <tr key={p.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                <td className="py-2"><DeptBadge dept={p.department} color={UTIL_HEX[p.department]} /></td>
                <td style={{ color: 'var(--text)' }}>{p.purpose}</td>
                <td className="font-mono" style={{ color: 'var(--text-dim)' }}>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</td>
                <td><StatusBadge status={p.status} /></td>
              </tr>
            ))}
            {roadProjects.length === 0 && <tr><td colSpan={4} className="py-4 text-center" style={{ color: 'var(--text-faint)' }}>No active projects on this road.</td></tr>}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span style={{ color: 'var(--text-faint)' }}>{label}</span>
      <span style={{ color: 'var(--text)' }}>{value}</span>
    </div>
  );
}
