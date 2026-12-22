import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, Cell } from 'recharts';
import { useAppStore } from '../store/AppStore';
import { historyForCity } from '../data/history';
import { getRoad } from '../data/roads';
import { Panel, MetricRow } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { lakh } from '../lib/format';
import { DEPARTMENTS } from '../data/types';

export default function Analytics() {
  const { projects, conflicts, plans, cityId, city } = useAppStore();
  const history = useMemo(() => historyForCity(cityId), [cityId]);

  const byDept = useMemo(
    () => DEPARTMENTS.map((d) => ({ dept: d, count: projects.filter((p) => p.department === d && p.status !== 'Completed').length, fill: UTIL_HEX[d] })),
    [projects],
  );

  const byMonth = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of history) {
      const m = h.date.slice(0, 7);
      map.set(m, (map.get(m) || 0) + 1);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
  }, [history]);

  const repeatedRoads = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of history) map.set(h.roadId, (map.get(h.roadId) || 0) + 1);
    return Array.from(map.entries())
      .map(([roadId, count]) => ({ name: getRoad(roadId)?.name.split(' (')[0] ?? roadId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [history]);

  const approvedPlans = plans.filter((plan) => plan.status === 'Coordination Approved');
  const coordinationRate = plans.length ? Math.round((approvedPlans.length / plans.length) * 100) : 0;
  const pendingConflicts = conflicts.filter((conflict) => conflict.status === 'Awaiting Coordination');
  const potentialSavings = pendingConflicts.reduce((sum, conflict) => sum + conflict.savingsLakh, 0);
  const approvedSavingsEstimate = approvedPlans.reduce((sum, plan) => sum + plan.savingsLakh, 0);
  const approvedDisruptionReduction = approvedPlans.reduce(
    (sum, plan) => sum + Math.max(0, plan.disruptionBefore - plan.disruptionAfter),
    0,
  );

  const potentiallyCoordinatedProjectIds = new Set(
    pendingConflicts.flatMap((conflict) => conflict.projects.map((project) => project.id)),
  );
  const beforeAfter = [
    { name: 'Separate project excavations', excavations: potentiallyCoordinatedProjectIds.size },
    { name: 'Shared work groups (model)', excavations: pendingConflicts.length },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Analytics — {city.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>Illustrative analysis for {city.name}. The generated demo records and model outputs are not verified municipal performance data.</p>
      </div>

      <MetricRow
        items={[
          { label: 'Conflicts Detected', value: String(conflicts.length) },
          { label: 'Approved Plans', value: String(approvedPlans.length), accent: 'var(--risk-low)' },
          { label: 'Coordination Rate', value: `${coordinationRate}%`, accent: 'var(--accent)' },
          { label: 'Potential Savings', value: lakh(potentialSavings), accent: 'var(--risk-moderate)' },
          { label: 'Approved Plan Savings Estimate', value: lakh(approvedSavingsEstimate), accent: 'var(--risk-low)' },
          { label: 'Modelled Disruption Reduction', value: `${approvedDisruptionReduction}d`, accent: 'var(--risk-low)' },
        ]}
      />

      <div className="grid grid-cols-2 gap-4">
        <Panel title="Current Projects by Department">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byDept}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="dept" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text)' }} />
              <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                {byDept.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Historical Demo Records by Month">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={byMonth}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: 'var(--text-dim)', fontSize: 10.5 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text)' }} />
              <Line type="monotone" dataKey="count" stroke="var(--u-water)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Repeatedly Excavated Roads">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={repeatedRoads} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="name" type="category" width={140} tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text)' }} />
              <Bar dataKey="count" fill="var(--u-telecom)" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Potential Excavations — Separate vs Shared Work Groups">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={beforeAfter}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text)' }} />
              <Bar dataKey="excavations" fill="var(--risk-low)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
