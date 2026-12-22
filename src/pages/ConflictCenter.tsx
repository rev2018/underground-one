import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../store/AppStore';
import { Panel, Button, RiskBadge, DeptBadge, StatusBadge, EmptyState } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate, lakh } from '../lib/format';
import type { ConflictGroup } from '../lib/engine';
import type { RiskLevel } from '../data/types';

const RISK_FILTERS: RiskLevel[] = ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'];

export default function ConflictCenter() {
  const { conflicts, plans, createPlanFromConflict, respondToPlan, rescheduleConflict, cityId, city } = useAppStore();
  const [params] = useSearchParams();
  const focusId = params.get('focus');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [selectedId, setSelectedId] = useState<string | null>(focusId || null);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);

  // Reset the selection whenever the city changes so a Jaipur conflict can't
  // stay "selected" while browsing Jodhpur.
  useEffect(() => {
    setSelectedId(null);
    setShowReject(false);
    setRejectReason('');
  }, [cityId]);

  useEffect(() => {
    setShowReject(false);
    setRejectReason('');
  }, [selectedId]);

  const filtered = riskFilter === 'All' ? conflicts : conflicts.filter((c) => c.risk === riskFilter);
  // Always resolve the selection against the current (possibly just-recalculated) conflict
  // list, so accepting/rejecting/rescheduling immediately reflects in the detail panel.
  const selected = selectedId ? conflicts.find((c) => c.id === selectedId) ?? null : null;

  function planFor(c: ConflictGroup) {
    return plans.find((p) => p.roadId === c.roadId && p.projectIds.join() === c.projects.map((x) => x.id).join());
  }

  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-2 space-y-4">
        <div>
          <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Active Conflicts — {city.name}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{conflicts.length} modelled spatial-temporal overlaps. Road chainage, project records and utilities are generated demo data, not verified municipal GIS.</p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(['All', ...RISK_FILTERS] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              className="px-2.5 py-1 rounded-[4px] text-[11.5px]"
              style={{
                background: riskFilter === r ? 'var(--surface-2)' : 'transparent',
                border: '1px solid var(--border)',
                color: riskFilter === r ? 'var(--text)' : 'var(--text-dim)',
              }}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className="w-full text-left p-3.5 rounded-[4px]"
              style={{
                background: selected?.id === c.id ? 'var(--surface-2)' : 'var(--surface)',
                border: `1px solid ${selected?.id === c.id ? 'var(--u-water)' : 'var(--border)'}`,
              }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13.5px] font-semibold" style={{ color: 'var(--text)' }}>{c.road.name}</span>
                <RiskBadge risk={c.risk} />
              </div>
              <div className="text-[11.5px] mb-2" style={{ color: 'var(--text-dim)' }}>{c.projects.length} projects</div>
              <div className="flex flex-wrap gap-1 mb-2">
                {c.departments.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}
              </div>
              <div className="flex items-center justify-between text-[11.5px]">
                <span style={{ color: 'var(--risk-low)' }}>{lakh(c.savingsLakh)} saving</span>
                <StatusBadge status={planFor(c)?.status ?? c.status} />
              </div>
            </button>
          ))}
          {filtered.length === 0 && <EmptyState title="No conflicts match this filter" />}
        </div>
      </div>

      <div className="col-span-3">
        {!selected && <Panel><EmptyState title="Select a conflict" hint="Choose a conflict from the list to see the detected overlap and coordination plan." /></Panel>}
        {selected && (
          <ConflictDetail
            conflict={selected}
            plan={planFor(selected)}
            onCreatePlan={() => createPlanFromConflict(selected)}
            onAccept={(id) => respondToPlan(id, 'Coordination Approved')}
            onReject={(id, reason) => { respondToPlan(id, 'Rejected', reason); setShowReject(false); setRejectReason(''); }}
            onReschedule={(newStart, newEnd) => rescheduleConflict(selected, newStart, newEnd)}
            showReject={showReject}
            setShowReject={setShowReject}
            rejectReason={rejectReason}
            setRejectReason={setRejectReason}
          />
        )}
      </div>
    </div>
  );
}

function ConflictDetail({
  conflict, plan, onCreatePlan, onAccept, onReject, onReschedule, showReject, setShowReject, rejectReason, setRejectReason,
}: {
  conflict: ConflictGroup;
  plan: ReturnType<typeof useAppStore>['plans'][number] | undefined;
  onCreatePlan: () => void;
  onAccept: (id: string) => void;
  onReject: (id: string, reason: string) => void;
  onReschedule: (newStart: string, newEnd: string) => void;
  showReject: boolean;
  setShowReject: (b: boolean) => void;
  rejectReason: string;
  setRejectReason: (s: string) => void;
}) {
  const [showReschedule, setShowReschedule] = useState(false);
  const [newStart, setNewStart] = useState(conflict.windowStart);
  const [newEnd, setNewEnd] = useState(conflict.windowEnd);
  const first = conflict.projects[0];
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    setShowReschedule(false);
    setNewStart(conflict.windowStart);
    setNewEnd(conflict.windowEnd);
  }, [conflict.id, conflict.windowStart, conflict.windowEnd]);

  return (
    <div className="space-y-4">
      <Panel title={conflict.road.name} right={<RiskBadge risk={conflict.risk} />}>
        <div className="text-[12.5px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Why was this conflict detected?</div>
        <p className="text-[13px] mb-4" style={{ color: 'var(--text)' }}>
          {first.department} work is scheduled on {conflict.road.name} from {fmtDate(first.startDate)} to {fmtDate(first.endDate)}.{' '}
          {conflict.departments.filter((d) => d !== first.department).join(', ')} project{conflict.departments.length > 2 ? 's' : ''} overlap
          {' '}the same road segment within the same execution window.
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Detected Overlap — Timeline</div>
            <div className="space-y-1.5">
              {conflict.projects.map((p) => (
                <div key={p.id} className="flex items-center gap-2 text-[12px]">
                  <DeptBadge dept={p.department} color={UTIL_HEX[p.department]} />
                  <span className="font-mono" style={{ color: 'var(--text-dim)' }}>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: 'var(--text-faint)' }}>Departments in Overlapping Demo Projects</div>
            <div className="flex flex-wrap gap-1.5">
              {conflict.departments.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Recommended Coordination Plan">
        <div className="flex flex-wrap gap-1.5 mb-3">
          {conflict.departments.map((d) => <DeptBadge key={d} dept={d} color={UTIL_HEX[d]} />)}
        </div>
        <div className="text-[12.5px] mb-3" style={{ color: 'var(--text-dim)' }}>
          Combined window: <span className="font-mono" style={{ color: 'var(--text)' }}>{fmtDate(conflict.windowStart)} – {fmtDate(conflict.windowEnd)}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-2.5 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
            <div style={{ color: 'var(--text-faint)' }} className="text-[11px]">Potential saving</div>
            <div className="font-semibold" style={{ color: 'var(--risk-low)' }}>{lakh(conflict.savingsLakh)}</div>
          </div>
          <div className="p-2.5 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
            <div style={{ color: 'var(--text-faint)' }} className="text-[11px]">Disruption</div>
            <div style={{ color: 'var(--text)' }}>{conflict.disruptionBefore}d → {conflict.disruptionAfter}d</div>
          </div>
        </div>

        {(!plan || plan.status === 'Rejected') && (
          <Button onClick={onCreatePlan}>{plan ? 'Create Revised Coordination Plan' : 'Create Coordination Plan'}</Button>
        )}

        {plan && (
          <div className="space-y-3">
            <div className="p-3 rounded-[4px]" style={{ background: 'var(--surface-2)' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-semibold font-mono" style={{ color: 'var(--text)' }}>COORDINATION PLAN #{plan.id}</span>
                <StatusBadge status={plan.status} />
              </div>
              <div className="grid grid-cols-2 gap-y-1 text-[12px]">
                <span style={{ color: 'var(--text-faint)' }}>Road</span><span style={{ color: 'var(--text)' }}>{conflict.road.name}</span>
                <span style={{ color: 'var(--text-faint)' }}>Execution</span><span className="font-mono" style={{ color: 'var(--text)' }}>{fmtDate(plan.windowStart)} – {fmtDate(plan.windowEnd)}</span>
                <span style={{ color: 'var(--text-faint)' }}>Modelled shared work packages</span><span style={{ color: 'var(--text)' }}>1</span>
                <span style={{ color: 'var(--text-faint)' }}>Modelled restoration cycles</span><span style={{ color: 'var(--text)' }}>1</span>
                <span style={{ color: 'var(--text-faint)' }}>Estimated savings</span><span style={{ color: 'var(--risk-low)' }}>{lakh(plan.savingsLakh)}</span>
              </div>
              {plan.rejectionReason && <p className="mt-2 text-[11.5px]" style={{ color: 'var(--risk-critical)' }}>Rejection reason: {plan.rejectionReason}</p>}
              <div className="mt-3 space-y-1">
                {plan.departments.map((d) => (
                  <div key={d} className="flex items-center justify-between text-[12px]">
                    <DeptBadge dept={d} color={UTIL_HEX[d]} />
                    <StatusBadge status={plan.departmentResponses[d] === 'Pending' ? 'Pending Approval' : plan.status} />
                  </div>
                ))}
              </div>
            </div>

            {plan.status === 'Awaiting Coordination' && (
              <div className="flex gap-2">
                <Button onClick={() => onAccept(plan.id)}>Accept Coordination</Button>
                <Button variant="secondary" onClick={() => setShowReschedule((s) => !s)}>Suggest New Date</Button>
                <Button variant="danger" onClick={() => setShowReject(true)}>Reject Recommendation</Button>
              </div>
            )}
            {showReschedule && (
              <div className="p-3 rounded-[4px] space-y-2" style={{ background: 'var(--surface-2)' }}>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="block text-[11px] mb-1" style={{ color: 'var(--text-faint)' }}>New start</span>
                    <input type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} className="w-full text-[12.5px] p-1.5 rounded-[4px]" style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }} />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] mb-1" style={{ color: 'var(--text-faint)' }}>New end</span>
                    <input type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} className="w-full text-[12.5px] p-1.5 rounded-[4px]" style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }} />
                  </label>
                </div>
                <Button
                  disabled={!newStart || !newEnd || newStart < todayIso || newEnd < newStart}
                  onClick={() => { onReschedule(newStart, newEnd); setShowReschedule(false); }}
                >
                  Confirm New Date &amp; Re-evaluate
                </Button>
                {newStart && newStart < todayIso && (
                  <p className="text-[11.5px]" style={{ color: 'var(--risk-critical)' }}>A new execution window must start today or later.</p>
                )}
                {newEnd && newStart && newEnd < newStart && (
                  <p className="text-[11.5px]" style={{ color: 'var(--risk-critical)' }}>End date cannot be before start date.</p>
                )}
              </div>
            )}
            {showReject && (
              <div className="p-3 rounded-[4px] space-y-2" style={{ background: 'var(--surface-2)' }}>
                <textarea
                  className="w-full text-[12.5px] p-2 rounded-[4px]"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
                  rows={2}
                  placeholder="Reason for rejecting this recommendation (required)…"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <Button variant="danger" disabled={!rejectReason.trim()} onClick={() => onReject(plan.id, rejectReason.trim())}>Confirm Rejection</Button>
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
