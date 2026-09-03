import { useEffect, useMemo, useState } from 'react';
import { roadsForCity, getRoad } from '../data/roads';
import { utilitiesForRoad } from '../data/utilities';
import type { Department } from '../data/types';
import { DEPARTMENTS } from '../data/types';
import { Panel, Button, DeptBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { useAppStore } from '../store/AppStore';
import { AlertTriangle } from 'lucide-react';

const EMERGENCY_TYPES = ['Gas leak', 'Burst water pipeline', 'Electrical fault', 'Sewer collapse', 'Structural infrastructure failure'];
const SEVERITIES = ['Moderate', 'High', 'Severe', 'Life-safety'];

export default function Emergency() {
  const { addNotification, cityId, city } = useAppStore();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);
  const [type, setType] = useState(EMERGENCY_TYPES[0]);
  const [roadId, setRoadId] = useState(roads[0].id);
  const [department, setDepartment] = useState<Department>('Gas');
  const [severity, setSeverity] = useState(SEVERITIES[1]);
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setRoadId(roads[0].id);
    setSubmitted(false);
  }, [cityId]); // eslint-disable-line react-hooks/exhaustive-deps

  const road = getRoad(roadId)!;
  const utilities = utilitiesForRoad(roadId);
  const affected = Array.from(new Set(utilities.filter((u) => u.department !== department).map((u) => u.department)))
    .filter((d) => utilities.find((u) => u.department === d)!.depthM < 3.5)
    .slice(0, 3);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    addNotification({ type: 'emergency', message: `Emergency excavation reported on ${road.name} — ${type}.`, roadId });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[19px] font-semibold flex items-center gap-2" style={{ color: 'var(--risk-critical)' }}>
          Emergency Excavation — {city.name}
        </h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
          Emergency work is never blocked. This mode provides immediate underground infrastructure intelligence and notifies affected departments.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <Panel title="Emergency Report">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Field label="Emergency Type">
              <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                {EMERGENCY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Location (Road)">
              <select className="input" value={roadId} onChange={(e) => setRoadId(e.target.value)}>
                {roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <Field label="Reporting Department">
              <select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department)}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Severity">
              <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Description">
              <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the emergency situation…" />
            </Field>
            <Button variant="danger" type="submit">Report Emergency</Button>
          </form>
        </Panel>

        <div>
          {!submitted && <Panel><p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>Submit the report to run an immediate infrastructure check for this location.</p></Panel>}
          {submitted && (
            <div className="space-y-4">
              <Panel title="Emergency Infrastructure Check">
                <div className="grid grid-cols-2 gap-2">
                  {utilities.map((u) => (
                    <div key={u.id} className="flex items-center justify-between p-2 rounded-[4px] text-[12px]" style={{ background: 'var(--surface-2)' }}>
                      <DeptBadge dept={u.department} color={UTIL_HEX[u.department]} />
                      <span style={{ color: 'var(--text-dim)' }}>{u.depthM}m</span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel title="Safety Alerts">
                <div className="space-y-2">
                  {affected.map((d) => (
                    <div key={d} className="flex items-center gap-2 p-2.5 text-[12.5px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                      <AlertTriangle size={14} style={{ color: 'var(--risk-high)', flexShrink: 0 }} />
                      {d} infrastructure nearby
                    </div>
                  ))}
                  {affected.length === 0 && <p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>No high-proximity utility conflicts detected.</p>}
                </div>
              </Panel>

              <Panel title="Affected Departments">
                <div className="flex flex-wrap gap-2">
                  {affected.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}
                  {affected.length === 0 && <span className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>None — isolated work area.</span>}
                </div>
                <p className="text-[11.5px] mt-2" style={{ color: 'var(--text-faint)' }}>These departments have been notified in the prototype.</p>
              </Panel>

              <Panel title="Traffic Advisory">
                <p className="text-[12.5px]" style={{ color: 'var(--text)' }}>
                  {road.traffic === 'High' || road.traffic === 'Very High'
                    ? `${road.traffic} traffic corridor — suggested diversion required while work is underway.`
                    : `${road.traffic} traffic corridor — standard signage and cordoning sufficient.`}
                </p>
              </Panel>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .input { width: 100%; padding: 7px 10px; font-size: 13px; border-radius: 4px; background: var(--surface-2); border: 1px solid var(--border); color: var(--text); outline: none; }
        .input:focus { border-color: var(--risk-critical); }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11.5px] mb-1" style={{ color: 'var(--text-dim)' }}>{label}</span>
      {children}
    </label>
  );
}
