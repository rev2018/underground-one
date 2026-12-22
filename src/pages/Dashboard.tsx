import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { roadsForCity } from '../data/roads';
import { useAppStore } from '../store/AppStore';
import { Panel, RiskBadge, DeptBadge, StatusBadge, Button, MetricRow } from '../components/ui';
import InfraMap, { DEFAULT_LAYERS, UTIL_HEX } from '../components/InfraMap';
import { lakh, fmtDate } from '../lib/format';
import { daysSince } from '../lib/engine';
import { ArrowRight } from 'lucide-react';
import { useOsmRoads } from '../hooks/useOsmRoads';

export default function Dashboard() {
  const { conflicts, projects, cityId, city } = useAppStore();
  const navigate = useNavigate();
  const ROADS = useMemo(() => roadsForCity(cityId), [cityId]);
  const { roads: osmRoads, loading: osmLoading, error: osmError } = useOsmRoads(cityId, city.lat, city.lng);

  const activeExcavations = projects.filter((p) => p.status === 'Active').length;
  const pendingRequests = projects.filter((p) => p.status === 'Pending Approval').length;
  const criticalConflicts = conflicts.filter((c) => c.risk === 'CRITICAL').length;
  const coordinationOpportunities = conflicts.length;
  const pendingCoordination = conflicts.filter((conflict) => conflict.status === 'Awaiting Coordination');
  const totalSavings = pendingCoordination.reduce((sum, conflict) => sum + conflict.savingsLakh, 0);
  const disruptionAvoided = pendingCoordination.reduce((sum, conflict) => sum + Math.max(0, conflict.disruptionBefore - conflict.disruptionAfter), 0);

  const recentlyResurfacedRisks = useMemo(
    () =>
      ROADS.filter((r) => daysSince(r.lastResurfaced) >= 0 && daysSince(r.lastResurfaced) < 90 && projects.some((p) => p.roadId === r.id && p.status !== 'Completed'))
        .map((r) => ({
          road: r,
          project: projects.find((p) => p.roadId === r.id && p.status !== 'Completed')!,
          days: daysSince(r.lastResurfaced),
        }))
        .slice(0, 4),
    [projects, ROADS],
  );

  const upcoming = useMemo(
    () =>
      [...projects]
        .filter((p) => p.status !== 'Completed')
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .slice(0, 8),
    [projects],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[18px] font-semibold" style={{ color: 'var(--text)' }}>Municipal Infrastructure Coordination — {city.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
          Demo monitoring of planned, active and historical road excavation scenarios across Water, Electricity, Gas, Sewerage and Telecom. Figures are estimates, not verified municipal records.
        </p>
      </div>

      <div className="rounded-[4px] p-3 text-[11.5px]" style={{ background: 'color-mix(in srgb, var(--risk-moderate) 10%, var(--surface))', border: '1px solid color-mix(in srgb, var(--risk-moderate) 35%, var(--border))', color: 'var(--text-dim)' }}>
        DEMO MODE — city road records, resurfacing dates, excavation history, utilities and project values are generated examples. The estimates are illustrative and must not be used as verified municipal or field information.
      </div>
      <MetricRow
        items={[ 
          { label: 'Active Excavations', value: String(activeExcavations) },
          { label: 'Pending Requests', value: String(pendingRequests) },
          { label: 'Critical Conflicts', value: String(criticalConflicts), accent: criticalConflicts > 0 ? 'var(--risk-critical)' : undefined },
          { label: 'Coordination Options', value: String(coordinationOpportunities), accent: 'var(--accent)' },
          { label: 'Potential Savings', value: lakh(totalSavings), accent: 'var(--risk-low)' },
          { label: 'Potential Disruption Reduction', value: `${disruptionAvoided}d`, accent: 'var(--risk-low)' },
        ]}
      />

      <Panel
        title="City Infrastructure Map"
        right={<button onClick={() => navigate('/map')} className="text-[12px] flex items-center gap-1" style={{ color: 'var(--accent)' }}>Full map <ArrowRight size={13} /></button>}
      >
        <InfraMap osmRoads={osmRoads} osmLoading={osmLoading} osmError={osmError} layers={DEFAULT_LAYERS} height={380} />
        <p className="mt-3 text-[11px]" style={{ color: 'var(--text-faint)' }}>
          Live OpenStreetMap streets and road geometry. Demo excavation records are separate and are not falsely pinned to these roads.
        </p>
      </Panel>

      <div className="grid grid-cols-3 gap-5">
        <div className="col-span-2">
          <Panel title="Critical Conflicts & Coordination Opportunities" right={<button onClick={() => navigate('/conflicts')} className="text-[12px] flex items-center gap-1" style={{ color: 'var(--accent)' }}>View all <ArrowRight size={13} /></button>} bare>
            <table className="w-full text-[12.5px]">
              <thead>
                <tr style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border)' }} className="text-left">
                  <th className="px-4 py-2 font-medium">Road</th>
                  <th className="px-2 py-2 font-medium">Departments</th>
                  <th className="px-2 py-2 font-medium">Risk</th>
                  <th className="px-2 py-2 font-medium">Saving</th>
                  <th className="px-2 py-2 font-medium">Disruption</th>
                  <th className="px-4 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {conflicts.slice(0, 6).map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                    <td className="px-4 py-2.5 font-medium" style={{ color: 'var(--text)' }}>{c.road.name}</td>
                    <td className="px-2 py-2.5">
                      <div className="flex flex-wrap gap-2">{c.departments.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}</div>
                    </td>
                    <td className="px-2 py-2.5"><RiskBadge risk={c.risk} /></td>
                    <td className="px-2 py-2.5" style={{ color: 'var(--risk-low)' }}>{lakh(c.savingsLakh)}</td>
                    <td className="px-2 py-2.5" style={{ color: 'var(--text-dim)' }}>{c.disruptionBefore}d → {c.disruptionAfter}d</td>
                    <td className="px-4 py-2.5 text-right">
                      <Button size="sm" variant="secondary" onClick={() => navigate(`/conflicts?focus=${c.id}`)}>View</Button>
                    </td>
                  </tr>
                ))}
                {conflicts.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-6 text-center" style={{ color: 'var(--text-faint)' }}>No active conflicts detected.</td></tr>
                )}
              </tbody>
            </table>
          </Panel>
        </div>

        <Panel title="Recently Resurfaced Roads" bare>
          <div>
            {recentlyResurfacedRisks.length === 0 && <p className="text-[12.5px] p-4" style={{ color: 'var(--text-faint)' }}>No conflicts on recently resurfaced roads.</p>}
            {recentlyResurfacedRisks.map(({ road, project, days }, i) => (
              <button
                key={road.id}
                onClick={() => navigate(`/road/${road.id}`)}
                className="w-full text-left px-4 py-2.5 block"
                style={{ borderTop: i > 0 ? '1px solid var(--border-soft)' : undefined }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-medium" style={{ color: 'var(--text)' }}>{road.name}</span>
                  <span className="text-[10.5px]" style={{ color: 'var(--risk-moderate)' }}>{days}d ago</span>
                </div>
                <div className="text-[11px] mt-1" style={{ color: 'var(--text-dim)' }}>
                  Resurfaced {fmtDate(road.lastResurfaced)} · New {project.department} request {fmtDate(project.startDate)}
                </div>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Upcoming Excavation Activity" bare>
        <table className="w-full text-[12.5px]">
          <thead>
            <tr style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border)' }} className="text-left">
              <th className="px-4 py-2 font-medium">Project</th>
              <th className="px-2 py-2 font-medium">Department</th>
              <th className="px-2 py-2 font-medium">Road</th>
              <th className="px-2 py-2 font-medium">Window</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {upcoming.map((p) => {
              const road = ROADS.find((r) => r.id === p.roadId);
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-soft)' }} className="cursor-pointer" onClick={() => navigate(`/road/${p.roadId}`)}>
                  <td className="px-4 py-2 font-mono" style={{ color: 'var(--text-dim)' }}>{p.id.split('-PRJ-')[1] ? `PRJ-${p.id.split('-PRJ-')[1]}` : p.id}</td>
                  <td className="px-2 py-2"><DeptBadge dept={p.department} color={UTIL_HEX[p.department]} /></td>
                  <td className="px-2 py-2" style={{ color: 'var(--text)' }}>{road?.name.split(' (')[0]}</td>
                  <td className="px-2 py-2 font-mono" style={{ color: 'var(--text-dim)' }}>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</td>
                  <td className="px-4 py-2"><StatusBadge status={p.status} /></td>
                </tr>
              );
            })}
            {upcoming.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center" style={{ color: 'var(--text-faint)' }}>No upcoming activity.</td></tr>
            )}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
