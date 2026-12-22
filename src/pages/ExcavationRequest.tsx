import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roadsForCity } from '../data/roads';
import type { Department, Purpose, Urgency, Project } from '../data/types';
import { DEPARTMENTS } from '../data/types';
import { analyzeRequest, detectConflicts, type AnalysisResult } from '../lib/engine';
import { Panel, Button, RiskBadge, DeptBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate, lakh } from '../lib/format';
import { useAppStore } from '../store/AppStore';
import { nextProjectId } from '../data/projects';

const PURPOSES: Purpose[] = ['New Installation', 'Repair', 'Replacement', 'Maintenance', 'Emergency'];
const URGENCIES: Urgency[] = ['Normal', 'High', 'Critical', 'Emergency'];

function localDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function ExcavationRequest() {
  const { addProject, createPlanFromConflict, addNotification, cityId, city, projects: cityProjects } = useAppStore();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);

  const [department, setDepartment] = useState<Department>('Water');
  const [purpose, setPurpose] = useState<Purpose>('Repair');
  const [roadId, setRoadId] = useState(roads[0].id);
  const [startDate, setStartDate] = useState(() => localDateOffset(14));
  const [endDate, setEndDate] = useState(() => localDateOffset(22));
  const [startOffsetM, setStartOffsetM] = useState(0);
  const [lengthM, setLengthM] = useState(140);
  const [depthM, setDepthM] = useState(1.8);
  const [urgency, setUrgency] = useState<Urgency>('High');
  const [contractor, setContractor] = useState('Sunrise Pipeline Co.');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const navigate = useNavigate();

  // Reset the form to the new city's road list whenever the selected city changes,
  // so a Jaipur request can never be accidentally submitted against a Jodhpur road.
  useEffect(() => {
    setRoadId(roads[0].id);
    setResult(null);
  }, [cityId]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!startDate || !endDate) return setError('Please provide both a start and end date.');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedStart = new Date(`${startDate}T00:00:00`);
    const selectedEnd = new Date(`${endDate}T00:00:00`);
    const road = roads.find((item) => item.id === roadId);
    if (!Number.isFinite(selectedStart.getTime()) || !Number.isFinite(selectedEnd.getTime())) return setError('Please select valid dates.');
    if (selectedStart < today && urgency !== 'Emergency') return setError('Start date cannot be in the past. Emergency work can be recorded for an immediate response.');
    if (selectedEnd < selectedStart) return setError('End date cannot be before the start date.');
    if (!Number.isFinite(lengthM) || lengthM <= 0) return setError('Excavation length must be greater than zero.');
    if (!Number.isFinite(depthM) || depthM <= 0) return setError('Excavation depth must be greater than zero.');
    if (!Number.isFinite(startOffsetM) || startOffsetM < 0) return setError('Road segment start must be zero or greater.');
    if (!road || startOffsetM + lengthM > road.lengthKm * 1000) return setError('The selected excavation segment exceeds the listed road length.');

    const analysis = analyzeRequest({ department, roadId, startDate, endDate, lengthM, depthM, startOffsetM, urgency }, cityProjects);
    setResult(analysis);
  }

  function handleCreatePlan() {
    if (!result) return;
    // Register this request as a real pending project, then create/refresh the conflict for it.
    const proj: Project = {
      id: nextProjectId(cityId, cityProjects),
      cityId,
      roadId,
      department,
      purpose,
      startDate,
      endDate,
      lengthM,
      depthM,
      urgency,
      contractor,
      description,
      status: 'Pending Approval',
      estimatedCostLakh: result.independent.cost / Math.max(1, result.detectedProjects.length + 1),
      startOffsetM,
      endOffsetM: startOffsetM + lengthM,
      locationSource: 'simulated',
    };
    addProject(proj);
    // Recompute conflicts including the just-submitted project (store state hasn't re-rendered yet).
    const updatedConflicts = detectConflicts([...cityProjects, proj]);
    const matching = updatedConflicts.find((conflict) => conflict.projects.some((project) => project.id === proj.id));
    if (matching) {
      createPlanFromConflict(matching);
    } else {
      addNotification({ type: 'info', message: `Request submitted for ${result.road.name} — no overlapping department work found.`, roadId });
    }
    navigate('/conflicts');
  }

  return (
    <div className="grid grid-cols-2 gap-5">
      <Panel title={`New Excavation Request — ${city.name}`}>
        <form onSubmit={handleAnalyze} className="space-y-3.5">
          <Field label="Department">
            <select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department)}>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Project Purpose">
            <select className="input" value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose)}>
              {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Road">
            <select className="input" value={roadId} onChange={(e) => setRoadId(e.target.value)}>
              {roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date"><input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
            <Field label="End Date"><input type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
          </div>
          <Field label="Start distance from road beginning (m)">
            <input type="number" min="0" className="input" value={startOffsetM} onChange={(e) => setStartOffsetM(Number(e.target.value))} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Excavation Length (m)"><input type="number" className="input" value={lengthM} onChange={(e) => setLengthM(Number(e.target.value))} /></Field>
            <Field label="Excavation Depth (m)"><input type="number" step="0.1" className="input" value={depthM} onChange={(e) => setDepthM(Number(e.target.value))} /></Field>
          </div>
          <Field label="Urgency">
            <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value as Urgency)}>
              {URGENCIES.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
          <Field label="Contractor"><input className="input" value={contractor} onChange={(e) => setContractor(e.target.value)} /></Field>
          <Field label="Description">
            <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the scope of work…" />
          </Field>
          <div className="text-[11px] p-2.5 rounded-[4px]" style={{ background: 'var(--surface-2)', color: 'var(--text-faint)', border: '1px solid var(--border)' }}>
            Segment start and length are demo offsets along the selected road record. They are not surveyed chainage until verified GIS data is connected.
          </div>
          <Field label="Attachments">
            <div className="px-3 py-3 rounded-[4px] text-[11.5px]" style={{ border: '1px dashed var(--border)', color: 'var(--text-faint)', background: 'var(--surface-2)' }}>
              File upload is not connected in this prototype. Drawings and site photos are not uploaded or stored by this form.
            </div>
          </Field>

          {error && <div className="text-[12.5px] p-2.5 rounded-[4px]" style={{ background: 'color-mix(in srgb, var(--risk-critical) 15%, transparent)', color: 'var(--risk-critical)' }}>{error}</div>}

          <Button type="submit">Analyze Request</Button>
        </form>
      </Panel>

      <div>
        {!result && (
          <Panel><p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>Submit a request to run it against the demo spatial-temporal conflict engine. Its road offsets and utility inventory are simulated, not surveyed.</p></Panel>
        )}
        {result && (
          <div className="space-y-4">
            <Panel title="Analysis Complete">
              <div className="flex items-center gap-6 mb-4">
                <div>
                  <div className="text-[11px]" style={{ color: 'var(--text-faint)' }}>Conflict Score</div>
                  <div className="text-[32px] font-bold" style={{ color: 'var(--text)' }}>{result.score.total}<span className="text-[16px]" style={{ color: 'var(--text-faint)' }}>/100</span></div>
                </div>
                <RiskBadge risk={result.risk} />
              </div>

              {result.detectedProjects.length > 0 && (
                <>
                  <div className="text-[11.5px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Detected Projects</div>
                  <div className="space-y-1.5 mb-4">
                    {result.detectedProjects.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-[12.5px] p-2 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                        <DeptBadge dept={p.department} color={UTIL_HEX[p.department]} />
                        <span className="font-mono" style={{ color: 'var(--text-dim)' }}>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3 text-[12.5px] mb-1">
                <div className="p-2.5 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                  <div style={{ color: 'var(--text-faint)' }}>Road condition</div>
                  <div style={{ color: result.recentlyResurfaced ? 'var(--risk-moderate)' : 'var(--text)' }}>
                    {result.recentlyResurfaced ? `Resurfaced ${result.resurfacedDaysAgo} days ago — flagged` : `Resurfaced ${result.resurfacedDaysAgo} days ago`}
                  </div>
                </div>
                <div className="p-2.5 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                  <div style={{ color: 'var(--text-faint)' }}>Historical excavation</div>
                  <div style={{ color: result.historyCount >= 3 ? 'var(--risk-moderate)' : 'var(--text)' }}>
                    {result.historyCount} excavations in last 14 months
                  </div>
                </div>
              </div>

              <div className="text-[11.5px] uppercase tracking-wide mt-3 mb-1.5" style={{ color: 'var(--text-faint)' }}>Simulated Utility Inventory — Not a Locate</div>
              <div className="grid grid-cols-2 gap-1.5">
                {result.nearbyUtilities.map((u) => (
                  <div key={u.id} className="flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                    <DeptBadge dept={u.department} color={UTIL_HEX[u.department]} />
                    <span style={{ color: 'var(--text-dim)' }}>demo {u.depthM}m</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Recommendation">
              <p className="text-[13.5px] font-semibold mb-1" style={{ color: result.detectedProjects.length > 0 ? 'var(--u-water)' : 'var(--risk-low)' }}>
                {result.recommendation.toUpperCase()}
              </p>
              {result.detectedProjects.length > 0 && (
                <p className="text-[12px]" style={{ color: 'var(--text-dim)' }}>
                  Suggested execution window: {fmtDate(result.coordinated.windowStart!)} – {fmtDate(result.coordinated.windowEnd!)}
                </p>
              )}
            </Panel>

            <Panel title="Cost Comparison">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                  <div className="text-[11.5px] mb-2" style={{ color: 'var(--text-faint)' }}>INDEPENDENT EXECUTION</div>
                  <Row label="Excavations" value={String(result.independent.excavationEvents)} />
                  <Row label="Estimated cost" value={lakh(result.independent.cost)} />
                  <Row label="Disruption" value={`${result.independent.disruptionDays} days`} />
                </div>
                <div className="p-3 rounded-[4px]" style={{ background: 'color-mix(in srgb, var(--risk-low) 10%, var(--surface-2))', border: '1px solid color-mix(in srgb, var(--risk-low) 35%, transparent)' }}>
                  <div className="text-[11.5px] mb-2" style={{ color: 'var(--risk-low)' }}>COORDINATED EXECUTION</div>
                  <Row label="Excavations" value={String(result.coordinated.excavationEvents)} />
                  <Row label="Estimated cost" value={lakh(result.coordinated.cost)} />
                  <Row label="Disruption" value={`${result.coordinated.disruptionDays} days`} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between p-3 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
                <div>
                  <div className="text-[10.5px]" style={{ color: 'var(--text-faint)' }}>Potential savings</div>
                  <div className="text-[20px] font-bold" style={{ color: 'var(--risk-low)' }}>{lakh(result.savingsLakh)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10.5px]" style={{ color: 'var(--text-faint)' }}>Disruption reduction</div>
                  <div className="text-[20px] font-bold" style={{ color: 'var(--risk-low)' }}>{Math.max(0, result.independent.disruptionDays - result.coordinated.disruptionDays)}d</div>
                </div>
              </div>
              <div className="mt-3">
                <Button onClick={handleCreatePlan}>Create Coordination Plan</Button>
              </div>
            </Panel>
          </div>
        )}
      </div>

      <style>{`
        .input { width: 100%; padding: 7px 10px; font-size: 13px; border-radius: 4px; background: var(--surface-2); border: 1px solid var(--border); color: var(--text); outline: none; }
        .input:focus { border-color: var(--u-water); }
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-[12px] py-0.5">
      <span style={{ color: 'var(--text-faint)' }}>{label}</span>
      <span style={{ color: 'var(--text)' }}>{value}</span>
    </div>
  );
}
