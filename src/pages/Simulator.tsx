import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { roadsForCity } from '../data/roads';
import { useAppStore } from '../store/AppStore';
import { estimateIndependent, estimateCoordinated } from '../lib/engine';
import { Panel, Button, DeptBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { lakh } from '../lib/format';
import type { Department } from '../data/types';
import { DEPARTMENTS } from '../data/types';

export default function Simulator() {
  const [params] = useSearchParams();
  const { projects, cityId, city } = useAppStore();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);
  const fromQuery = params.get('road');
  const [roadId, setRoadId] = useState(fromQuery && roads.some((r) => r.id === fromQuery) ? fromQuery : roads[0].id);
  const roadProjects = useMemo(() => projects.filter((p) => p.roadId === roadId && p.status !== 'Completed'), [projects, roadId]);
  const availableDepts = useMemo(() => Array.from(new Set(roadProjects.map((p) => p.department))), [roadProjects]);
  const [selectedDepts, setSelectedDepts] = useState<Set<Department>>(new Set(availableDepts));
  const [ran, setRan] = useState(false);

  useEffect(() => {
    const newRoads = roadsForCity(cityId);
    const newRoadId = newRoads[0].id;
    setRoadId(newRoadId);
    const newProjects = projects.filter((p) => p.roadId === newRoadId && p.status !== 'Completed');
    setSelectedDepts(new Set(newProjects.map((p) => p.department)));
    setRan(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityId]);

  function toggleDept(d: Department) {
    setSelectedDepts((prev) => {
      const next = new Set(prev);
      next.has(d) ? next.delete(d) : next.add(d);
      return next;
    });
    setRan(false);
  }

  function changeRoad(id: string) {
    setRoadId(id);
    const newProjects = projects.filter((p) => p.roadId === id && p.status !== 'Completed');
    setSelectedDepts(new Set(newProjects.map((p) => p.department)));
    setRan(false);
  }

  const selectedProjects = useMemo(() => roadProjects.filter((p) => selectedDepts.has(p.department)), [roadProjects, selectedDepts]);

  const result = useMemo(() => {
    if (!ran || selectedProjects.length < 2) return null;
    return { indep: estimateIndependent(selectedProjects), coord: estimateCoordinated(selectedProjects) };
  }, [ran, selectedProjects]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>What-If Simulator — {city.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>Model potential coordination using generated demo projects. Savings are only credited when every selected project shares a road segment; estimates are illustrative, not quotes.</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Panel title="Configuration">
          <label className="block mb-3">
            <span className="block text-[11.5px] mb-1" style={{ color: 'var(--text-dim)' }}>Road</span>
            <select value={roadId} onChange={(e) => changeRoad(e.target.value)} className="w-full px-3 py-1.5 text-[12.5px] rounded-[4px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
              {roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>

          <span className="block text-[11.5px] mb-1.5" style={{ color: 'var(--text-dim)' }}>Select projects to coordinate</span>
          <div className="space-y-1.5 mb-4">
            {DEPARTMENTS.map((d) => {
              const has = availableDepts.includes(d);
              return (
                <label key={d} className="flex items-center gap-2 text-[12.5px] py-1 px-2 rounded-[4px]" style={{ background: has ? 'var(--surface-2)' : 'transparent', opacity: has ? 1 : 0.4 }}>
                  <input type="checkbox" disabled={!has} checked={selectedDepts.has(d)} onChange={() => toggleDept(d)} className="accent-[var(--u-water)]" />
                  <DeptBadge dept={d} color={UTIL_HEX[d]} />
                  {!has && <span className="text-[10.5px]" style={{ color: 'var(--text-faint)' }}>no project</span>}
                </label>
              );
            })}
          </div>
          <Button disabled={selectedProjects.length < 2} onClick={() => setRan(true)}>Simulate Coordination</Button>
          {selectedProjects.length < 2 && <p className="text-[11.5px] mt-2" style={{ color: 'var(--text-faint)' }}>Select at least 2 departments with active projects on this road.</p>}
        </Panel>

        <div className="col-span-2">
          {!result && <Panel><p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>Configure a scenario and run the simulation to compare independent vs. coordinated execution. Projects without a common segment receive no assumed shared-trench savings.</p></Panel>}
          {result && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Panel title="Scenario A — Independent">
                  <Stat label="Excavations" value={String(result.indep.excavationEvents)} />
                  <Stat label="Estimated cost" value={lakh(result.indep.cost)} />
                  <Stat label="Restoration cycles" value={String(result.indep.restorationCycles)} />
                  <Stat label="Disruption" value={`${result.indep.disruptionDays} days`} />
                </Panel>
                <Panel title="Scenario B — Coordinated" className="ring-1" >
                  <Stat label="Excavations" value={String(result.coord.excavationEvents)} accent="var(--risk-low)" />
                  <Stat label="Estimated cost" value={lakh(result.coord.cost)} accent="var(--risk-low)" />
                  <Stat label="Restoration cycles" value={String(result.coord.restorationCycles)} accent="var(--risk-low)" />
                  <Stat label="Disruption" value={`${result.coord.disruptionDays} days`} accent="var(--risk-low)" />
                </Panel>
              </div>

              <Panel>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-[24px] font-bold" style={{ color: 'var(--risk-low)' }}>{lakh(Math.max(0, result.indep.cost - result.coord.cost))}</div>
                    <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-dim)' }}>POTENTIAL SAVING</div>
                  </div>
                  <div>
                    <div className="text-[24px] font-bold" style={{ color: 'var(--risk-low)' }}>{Math.max(0, result.indep.excavationEvents - result.coord.excavationEvents)}</div>
                    <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-dim)' }}>EXCAVATIONS AVOIDED</div>
                  </div>
                  <div>
                    <div className="text-[24px] font-bold" style={{ color: 'var(--risk-low)' }}>{Math.max(0, result.indep.disruptionDays - result.coord.disruptionDays)}</div>
                    <div className="text-[11.5px] mt-1" style={{ color: 'var(--text-dim)' }}>DISRUPTION DAYS REDUCED</div>
                  </div>
                </div>
              </Panel>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <span className="text-[12px]" style={{ color: 'var(--text-faint)' }}>{label}</span>
      <span className="text-[13px] font-semibold" style={{ color: accent || 'var(--text)' }}>{value}</span>
    </div>
  );
}
