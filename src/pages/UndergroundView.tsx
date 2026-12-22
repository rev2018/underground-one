import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { roadsForCity, getRoad } from '../data/roads';
import { utilitiesForRoad } from '../data/utilities';
import { Panel, DeptBadge, RiskBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate } from '../lib/format';
import type { UtilitySegment } from '../data/types';
import { useAppStore } from '../store/AppStore';

export default function UndergroundView() {
  const [params] = useSearchParams();
  const { cityId, city } = useAppStore();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);
  const fromQuery = params.get('road');
  const [roadId, setRoadId] = useState(fromQuery && roads.some((r) => r.id === fromQuery) ? fromQuery : roads[0].id);
  const [view, setView] = useState<'surface' | 'underground'>('underground');
  const [selected, setSelected] = useState<UtilitySegment | null>(null);

  useEffect(() => {
    setRoadId(roadsForCity(cityId)[0].id);
    setSelected(null);
  }, [cityId]);

  const road = getRoad(roadId) ?? roads[0];
  const utilities = utilitiesForRoad(road.id).sort((a, b) => a.depthM - b.depthM);

  const maxDepth = Math.max(3.5, ...utilities.map((u) => u.depthM + 0.5));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Underground Digital Twin — {city.name}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>Simulated demonstration data — schematic utility cross-section, not a surveyed digital twin.</p>
        </div>
        <div className="flex gap-2">
          <select value={roadId} onChange={(e) => setRoadId(e.target.value)} className="px-3 py-1.5 text-[12.5px] rounded-[4px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
            {roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <div className="flex rounded-[4px] overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            {(['surface', 'underground'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-3 py-1.5 text-[12.5px]"
                style={{ background: view === v ? 'var(--accent)' : 'var(--surface)', color: view === v ? '#FFFFFF' : 'var(--text-dim)', border: '1px solid var(--border)' }}
              >
                {v === 'surface' ? 'Surface View' : 'Underground View'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-[4px] p-3 text-[11.5px]" style={{ background: 'color-mix(in srgb, var(--risk-moderate) 12%, var(--surface))', border: '1px solid color-mix(in srgb, var(--risk-moderate) 35%, var(--border))', color: 'var(--text-dim)' }}>
        Depths, conditions and utility presence shown here are generated demo values. Horizontal bands are illustrative only; do not use this view to locate utilities or authorize excavation. A real digital twin requires surveyed utility coordinates and depth records.
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <Panel title={road.name}>
            {view === 'surface' ? (
              <div className="h-[380px] rounded-[4px] flex items-center justify-center" style={{ background: 'var(--surface-2)' }}>
                <svg width="100%" height="200" viewBox="0 0 600 200">
                  <rect x="0" y="90" width="600" height="40" fill="var(--surface-sunken)" />
                  <line x1="0" y1="110" x2="600" y2="110" stroke="var(--risk-moderate)" strokeWidth="2" strokeDasharray="16 12" />
                  <rect x="0" y="60" width="600" height="30" fill="var(--surface-sunken)" />
                  <rect x="0" y="130" width="600" height="30" fill="var(--surface-sunken)" />
                  <text x="300" y="45" textAnchor="middle" fill="#5B6773" fontSize="12">{road.name} — surface carriageway</text>
                </svg>
              </div>
            ) : (
              <CrossSection utilities={utilities} maxDepth={maxDepth} onSelect={setSelected} selected={selected} />
            )}
          </Panel>
        </div>

        <Panel title={selected ? `${selected.department} Line` : 'Utility Info'} className="h-fit">
          {!selected && <p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>Click a utility band in the cross-section to view its details.</p>}
          {selected && (
            <div className="space-y-2 text-[12.5px]">
              <DeptBadge dept={selected.department} color={UTIL_HEX[selected.department]} />
              <Row label="Owner" value={selected.owner} />
              <Row label="Approx. depth" value={`${selected.depthM} m`} />
              <Row label="Installed" value={fmtDate(selected.installedDate)} />
              <Row label="Condition" value={selected.condition} />
              <Row label="Last maintenance" value={fmtDate(selected.lastMaintenance)} />
              <div className="flex items-center justify-between pt-1">
                <span style={{ color: 'var(--text-faint)' }}>Risk</span>
                <RiskBadge risk={selected.risk} />
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function CrossSection({ utilities, maxDepth, onSelect, selected }: { utilities: UtilitySegment[]; maxDepth: number; onSelect: (u: UtilitySegment) => void; selected: UtilitySegment | null }) {
  const H = 380;
  const surfaceY = 40;
  const scale = (H - surfaceY - 20) / maxDepth;

  return (
    <div className="rounded-[4px] p-4" style={{ background: 'var(--surface-2)' }}>
      <svg width="100%" height={H} viewBox={`0 0 640 ${H}`}>
        <rect x="0" y="0" width="640" height={surfaceY} fill="var(--surface-sunken)" />
        <text x="320" y="26" textAnchor="middle" fill="var(--text)" fontSize="11" fontWeight={600}>ILLUSTRATIVE ROAD SURFACE</text>
        <rect x="0" y={surfaceY} width="640" height={H - surfaceY} fill="var(--surface-2)" />
        {[...Array(Math.ceil(maxDepth))].map((_, i) => (
          <g key={i}>
            <line x1="0" y1={surfaceY + i * scale} x2="640" y2={surfaceY + i * scale} stroke="var(--border)" strokeWidth="1" />
            <text x="8" y={surfaceY + i * scale + 12} fill="var(--text-faint)" fontSize="10">{i}m</text>
          </g>
        ))}
        {utilities.map((u, idx) => {
          const y = surfaceY + u.depthM * scale;
          const isSel = selected?.id === u.id;
          return (
            <g key={u.id} onClick={() => onSelect(u)} style={{ cursor: 'pointer' }}>
              <line x1="40" y1={y} x2="600" y2={y} stroke={UTIL_HEX[u.department]} strokeWidth={isSel ? 7 : 5} opacity={isSel ? 1 : 0.85} />
              <circle cx={70 + idx * 70} cy={y} r={isSel ? 8 : 6} fill={UTIL_HEX[u.department]} stroke="var(--surface)" strokeWidth="1.5" />
              <text x={70 + idx * 70} y={y - 12} textAnchor="middle" fill="var(--text)" fontSize="10.5" fontWeight={isSel ? 700 : 500}>{u.department}</text>
            </g>
          );
        })}
      </svg>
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
