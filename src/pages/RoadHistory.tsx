import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { roadsForCity, getRoad } from '../data/roads';
import { historyForRoad } from '../data/history';
import { Panel, DeptBadge } from '../components/ui';
import { UTIL_HEX } from '../components/InfraMap';
import { fmtDate } from '../lib/format';
import { daysSince } from '../lib/engine';
import { useAppStore } from '../store/AppStore';

export default function RoadHistory() {
  const [params] = useSearchParams();
  const { cityId, city } = useAppStore();
  const roads = useMemo(() => roadsForCity(cityId), [cityId]);
  const fromQuery = params.get('road');
  const [roadId, setRoadId] = useState(fromQuery && roads.some((r) => r.id === fromQuery) ? fromQuery : roads[0].id);

  useEffect(() => {
    const currentRoads = roadsForCity(cityId);
    setRoadId(currentRoads[0].id);
  }, [cityId]);

  const road = getRoad(roadId) ?? roads[0];
  const history = historyForRoad(road.id);
  const months14Count = history.filter((h) => { const age = daysSince(h.date); return age >= 0 && age <= 425; }).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>Road Excavation History — {city.name}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-dim)' }}>Chronological generated demo entries for illustrating repeated-corridor analysis; not verified municipal work orders.</p>
        </div>
        <select
          value={roadId}
          onChange={(e) => setRoadId(e.target.value)}
          className="px-3 py-1.5 text-[12.5px] rounded-[4px]"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
        >
          {roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      <div className="text-[11.5px] rounded-[4px] p-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-faint)' }}>
        Historical excavation entries below are generated demo records, not verified municipal work orders.
      </div>
      <Panel title={road.name}>
        <div className="grid grid-cols-4 gap-4 text-[12.5px] mb-2">
          <div><div style={{ color: 'var(--text-faint)' }}>Road type</div><div style={{ color: 'var(--text)' }}>{road.type}</div></div>
          <div><div style={{ color: 'var(--text-faint)' }}>Traffic</div><div style={{ color: 'var(--text)' }}>{road.traffic}</div></div>
          <div><div style={{ color: 'var(--text-faint)' }}>Length</div><div style={{ color: 'var(--text)' }}>{road.lengthKm} km</div></div>
          <div><div style={{ color: 'var(--text-faint)' }}>Last resurfaced</div><div style={{ color: 'var(--text)' }}>{fmtDate(road.lastResurfaced)}</div></div>
        </div>
      </Panel>

      <Panel title="Excavation History">
        {history.length === 0 && <p className="text-[12.5px]" style={{ color: 'var(--text-faint)' }}>No recorded excavations on this road.</p>}
        <div className="relative pl-5">
          <div className="absolute left-[7px] top-1 bottom-1 w-px" style={{ background: 'var(--border)' }} />
          <div className="space-y-5">
            {history.map((h) => (
              <div key={h.id} className="relative">
                <div className="absolute -left-5 top-1 w-3 h-3 rounded-full" style={{ background: UTIL_HEX[h.department], border: '2px solid var(--surface)' }} />
                <div className="text-[12px] font-mono mb-0.5" style={{ color: 'var(--text-faint)' }}>{fmtDate(h.date)}</div>
                <div className="flex items-center gap-2 mb-0.5">
                  <DeptBadge dept={h.department} color={UTIL_HEX[h.department]} />
                  <span className="text-[13px]" style={{ color: 'var(--text)' }}>{h.purpose}</span>
                </div>
                <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>{h.lengthM}m excavated</div>
              </div>
            ))}
          </div>
        </div>

        {months14Count >= 3 && (
          <div className="mt-5 p-3 rounded-[4px] flex items-center justify-between" style={{ background: 'color-mix(in srgb, var(--risk-high) 12%, var(--surface-2))', border: '1px solid color-mix(in srgb, var(--risk-high) 40%, transparent)' }}>
            <span className="text-[12.5px]" style={{ color: 'var(--text)' }}>{months14Count} excavations in last 14 months</span>
            <span className="text-[11.5px] font-semibold" style={{ color: 'var(--risk-high)' }}>REPEATED EXCAVATION CORRIDOR</span>
          </div>
        )}
      </Panel>
    </div>
  );
}
