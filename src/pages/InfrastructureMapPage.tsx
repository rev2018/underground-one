import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roadsForCity } from '../data/roads';
import { useAppStore } from '../store/AppStore';
import InfraMap, { DEFAULT_LAYERS, type MapLayers } from '../components/InfraMap';
import { Panel, Button, RiskBadge } from '../components/ui';
import { fmtDate } from '../lib/format';
import { daysSince } from '../lib/engine';
import { historyForRoad } from '../data/history';
import type { Road } from '../data/types';

const LAYER_LABELS: { key: keyof MapLayers; label: string }[] = [
  { key: 'roads', label: 'Roads' },
  { key: 'water', label: 'Water' },
  { key: 'electricity', label: 'Electricity' },
  { key: 'gas', label: 'Gas' },
  { key: 'sewerage', label: 'Sewerage' },
  { key: 'telecom', label: 'Telecom' },
  { key: 'activeProjects', label: 'Active Projects' },
  { key: 'plannedProjects', label: 'Planned Projects' },
  { key: 'conflictZones', label: 'Conflict Zones' },
  { key: 'highRisk', label: 'High-Risk Roads' },
];

export default function InfrastructureMapPage() {
  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);
  const [selected, setSelected] = useState<Road | null>(null);
  const { projects, conflicts, cityId, city } = useAppStore();
  const navigate = useNavigate();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);

  useEffect(() => setSelected(null), [cityId]);

  const toggle = (key: keyof MapLayers) => setLayers((l) => ({ ...l, [key]: !l[key] }));

  const roadProjects = selected ? projects.filter((p) => p.roadId === selected.id && p.status !== 'Completed') : [];
  const roadConflict = selected ? conflicts.find((c) => c.roadId === selected.id) : undefined;
  const roadHistory = selected ? historyForRoad(selected.id) : [];

  return (
    <div className="grid grid-cols-4 gap-4 h-[calc(100vh-104px)]">
      <div className="col-span-1 space-y-4 overflow-y-auto pr-1">
        <Panel title={`Layers — ${city.name}`}>
          <div className="space-y-1.5">
            {LAYER_LABELS.map((l) => (
              <label key={l.key} className="flex items-center gap-2 text-[12.5px] py-0.5 cursor-pointer" style={{ color: 'var(--text-dim)' }}>
                <input type="checkbox" checked={layers[l.key]} onChange={() => toggle(l.key)} className="accent-[var(--u-water)]" />
                {l.label}
              </label>
            ))}
          </div>
        </Panel>

        {selected ? (
          <Panel title={selected.name} right={<button onClick={() => setSelected(null)} className="text-[11px]" style={{ color: 'var(--text-faint)' }}>Close</button>}>
            <div className="space-y-2 text-[12.5px]" style={{ color: 'var(--text-dim)' }}>
              <Row label="Road type" value={selected.type} />
              <Row label="Traffic" value={selected.traffic} />
              <Row label="Last resurfaced" value={fmtDate(selected.lastResurfaced)} />
              <Row label="Excavations (24mo)" value={String(roadHistory.length)} />
              <Row label="Active projects" value={String(roadProjects.filter((p) => p.status === 'Active').length)} />
              <Row label="Upcoming projects" value={String(roadProjects.filter((p) => p.status !== 'Active').length)} />
              <div className="flex items-center justify-between pt-1">
                <span style={{ color: 'var(--text-faint)' }}>Risk</span>
                <RiskBadge risk={roadConflict?.risk ?? (daysSince(selected.lastResurfaced) < 60 ? 'MODERATE' : 'LOW')} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 mt-4">
              <Button size="sm" variant="secondary" onClick={() => navigate(`/underground?road=${selected.id}`)}>View Underground</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/history?road=${selected.id}`)}>View History</Button>
              <Button size="sm" onClick={() => navigate(`/simulator?road=${selected.id}`)}>Simulate Excavation</Button>
            </div>
          </Panel>
        ) : (
          <Panel><p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>Click a road on the map to inspect its infrastructure profile.</p></Panel>
        )}
      </div>

      <div className="col-span-3">
        <InfraMap roads={roads} layers={layers} onSelectRoad={setSelected} height="100%" />
      </div>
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
