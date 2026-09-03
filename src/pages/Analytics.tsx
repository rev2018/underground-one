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
    () => DEPARTMENTS.map((d) => ({ dept: d, count: projects.filter((p) => p.department === d).length, fill: UTIL_HEX[d] })),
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

  const resolved = plans.filter((p) => p.status === 'Coordination Approved').length;
  const coordinationRate = conflicts.length ? Math.round((resolved / conflicts.length) * 100) : 0;
  const totalSavings = conflicts.reduce((s, c) => s + c.savingsLakh, 0);
  const disruptionAvoided = conflicts.reduce((s, c) => s + (c.disruptionBefore - c.disruptionAfter), 0);

  const beforeAfter = [
    { name: 'Before Coordination', excavations: conflicts.reduce((s, c) => s + c.projects.length, 0) },
    { name: 'After Coordination', excavations: conflicts.length },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Analytics — {city.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>Coordination performance for {city.name}, derived from the live demo dataset.</p>
      </div>

      <MetricRow
        items={[
          { label: 'Conflicts Detected', value: String(conflicts.length) },
          { label: 'Conflicts Resolved', value: String(resolved), accent: 'var(--risk-low)' },
          { label: 'Coordination Rate', value: `${coordinationRate}%`, accent: 'var(--accent)' },
          { label: 'Estimated Cost Savings', value: lakh(totalSavings), accent: 'var(--risk-low)' },
          { label: 'Disruption Days Avoided', value: `${disruptionAvoided}d`, accent: 'var(--risk-low)' },
        ]}
      />

      <div className="grid grid-cols-2 gap-4">
        <Panel title="Excavations by Department">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byDept}>
              <CartesianGrid stroke="#E6E9ED" vertical={false} />
              <XAxis dataKey="dept" tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={{ stroke: '#D9DEE4' }} tickLine={false} />
              <YAxis tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #D9DEE4', fontSize: 12, color: '#17212B' }} />
              <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                {byDept.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Excavations by Month">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={byMonth}>
              <CartesianGrid stroke="#E6E9ED" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#5B6773', fontSize: 10.5 }} axisLine={{ stroke: '#D9DEE4' }} tickLine={false} />
              <YAxis tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #D9DEE4', fontSize: 12, color: '#17212B' }} />
              <Line type="monotone" dataKey="count" stroke="#2C6CA6" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Repeatedly Excavated Roads">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={repeatedRoads} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid stroke="#E6E9ED" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="name" type="category" width={140} tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #D9DEE4', fontSize: 12, color: '#17212B' }} />
              <Bar dataKey="count" fill="#B85E23" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Excavation Count — Before vs After Coordination">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={beforeAfter}>
              <CartesianGrid stroke="#E6E9ED" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={{ stroke: '#D9DEE4' }} tickLine={false} />
              <YAxis tick={{ fill: '#5B6773', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#FFFFFF', border: '1px solid #D9DEE4', fontSize: 12, color: '#17212B' }} />
              <Bar dataKey="excavations" fill="#3E7A4C" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
