import { useMemo, useState } from 'react';
import { useAppStore } from '../store/AppStore';
import { getRoad } from '../data/roads';
import { DeptBadge, StatusBadge, RiskBadge, Panel } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate, lakh } from '../lib/format';
import type { Department, Status } from '../data/types';
import { useNavigate } from 'react-router-dom';

export default function Projects() {
  const { projects, conflicts, city } = useAppStore();
  const [dept, setDept] = useState<Department | 'All'>('All');
  const [status, setStatus] = useState<Status | 'All'>('All');
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (dept !== 'All' && p.department !== dept) return false;
      if (status !== 'All' && p.status !== status) return false;
      const road = getRoad(p.roadId);
      if (q && !(road?.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    });
  }, [projects, dept, status, q]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Projects — {city.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{projects.length} excavation projects tracked across all departments.</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by road or project ID…"
          className="px-3 py-1.5 text-[12.5px] rounded-[4px]"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
        />
        <select value={dept} onChange={(e) => setDept(e.target.value as any)} className="px-2.5 py-1.5 text-[12.5px] rounded-[4px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
          <option value="All">All Departments</option>
          {(['Water', 'Electricity', 'Gas', 'Sewerage', 'Telecom'] as Department[]).map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as any)} className="px-2.5 py-1.5 text-[12.5px] rounded-[4px]" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}>
          <option value="All">All Statuses</option>
          {(['Planned', 'Pending Approval', 'Active', 'Coordinated', 'Completed', 'Emergency'] as Status[]).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <Panel>
        <table className="w-full text-[12.5px]">
          <thead>
            <tr style={{ color: 'var(--text-faint)' }} className="text-left">
              <th className="pb-2 font-normal">Project ID</th>
              <th className="pb-2 font-normal">Department</th>
              <th className="pb-2 font-normal">Road</th>
              <th className="pb-2 font-normal">Window</th>
              <th className="pb-2 font-normal">Status</th>
              <th className="pb-2 font-normal">Risk</th>
              <th className="pb-2 font-normal">Cost</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const road = getRoad(p.roadId);
              const conflict = conflicts.find((c) => c.roadId === p.roadId && c.projects.some((x) => x.id === p.id));
              return (
                <tr key={p.id} style={{ borderTop: '1px solid var(--border-soft)' }} className="cursor-pointer" onClick={() => navigate(`/road/${p.roadId}`)}>
                  <td className="py-2 font-mono" style={{ color: 'var(--text-dim)' }}>{p.id}</td>
                  <td><DeptBadge dept={p.department} color={UTIL_HEX[p.department]} /></td>
                  <td style={{ color: 'var(--text)' }}>{road?.name}</td>
                  <td className="font-mono" style={{ color: 'var(--text-dim)' }}>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td>{conflict ? <RiskBadge risk={conflict.risk} /> : <span style={{ color: 'var(--text-faint)' }}>—</span>}</td>
                  <td style={{ color: 'var(--text)' }}>{lakh(p.estimatedCostLakh)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="text-center py-6 text-[12.5px]" style={{ color: 'var(--text-faint)' }}>No projects match these filters.</p>}
      </Panel>
    </div>
  );
}
