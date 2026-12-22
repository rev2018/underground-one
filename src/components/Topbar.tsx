import { useMemo, useState } from 'react';
import { Search, Bell, CheckCheck, AlertOctagon, AlertTriangle, Info, CheckCircle2, Siren, Sun, Moon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { roadsForCity } from '../data/roads';
import { historyForRoad } from '../data/history';
import { useAppStore } from '../store/AppStore';
import CitySelector from './CitySelector';

const NOTIF_ICON: Record<string, { Icon: typeof Bell; color: string }> = {
  critical: { Icon: AlertOctagon, color: 'var(--risk-critical)' },
  warning: { Icon: AlertTriangle, color: 'var(--risk-moderate)' },
  info: { Icon: Info, color: 'var(--accent)' },
  success: { Icon: CheckCircle2, color: 'var(--risk-low)' },
  emergency: { Icon: Siren, color: 'var(--risk-critical)' },
};

export default function Topbar() {
  const [query, setQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const { notifications, conflicts, projects, markRead, markAllRead, cityId, city, theme, toggleTheme } = useAppStore();
  const navigate = useNavigate();

  const roads = useMemo(() => roadsForCity(cityId), [cityId]);

  const roadResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return roads.filter((r) => r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)).slice(0, 5);
  }, [query, roads]);

  const projectResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return projects
      .filter((p) => p.id.toLowerCase().includes(q) || p.department.toLowerCase().includes(q) || p.contractor.toLowerCase().includes(q))
      .slice(0, 4);
  }, [query, projects]);

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <header
      className="h-14 shrink-0 flex items-center gap-4 px-5 sticky top-0 z-20"
      style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
    >
      <div className="relative flex-1 max-w-md">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${city.name} roads, projects, departments…`}
          className="w-full pl-8 pr-3 py-[7px] text-[13px] outline-none"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
        />
        {(roadResults.length > 0 || projectResults.length > 0) && (
          <div
            className="absolute top-full left-0 mt-1 w-full overflow-hidden shadow-md z-30"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            {roadResults.map((r) => {
              const projCount = projects.filter((p) => p.roadId === r.id && p.status !== 'Completed').length;
              const hist = historyForRoad(r.id).length;
              const confCount = conflicts.filter((c) => c.roadId === r.id).length;
              return (
                <button
                  key={r.id}
                  onClick={() => {
                    navigate(`/road/${r.id}`);
                    setQuery('');
                  }}
                  className="w-full text-left px-3 py-2 text-[12.5px] hover:bg-[var(--surface-2)]"
                  style={{ borderBottom: '1px solid var(--border-soft)' }}
                >
                  <div style={{ color: 'var(--text)' }} className="font-medium">{r.name}</div>
                  <div style={{ color: 'var(--text-faint)' }} className="text-[11px] mt-0.5">
                    {projCount} active projects · {hist} historical excavations · {confCount} conflicts · {r.traffic} traffic
                  </div>
                </button>
              );
            })}
            {projectResults.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  navigate(`/road/${p.roadId}`);
                  setQuery('');
                }}
                className="w-full text-left px-3 py-2 text-[12.5px] hover:bg-[var(--surface-2)]"
                style={{ borderBottom: '1px solid var(--border-soft)' }}
              >
                <div style={{ color: 'var(--text)' }} className="font-medium"><span className="font-mono">{p.id}</span> — {p.department}</div>
                <div style={{ color: 'var(--text-faint)' }} className="text-[11px] mt-0.5">{p.purpose} · {p.status} · {p.contractor}</div>
              </button>
            ))}
            {roadResults.length === 0 && projectResults.length === 0 && (
              <div className="px-3 py-3 text-[12px]" style={{ color: 'var(--text-faint)' }}>No matches in {city.name}.</div>
            )}
          </div>
        )}
      </div>

      <div className="flex-1" />

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        className="p-2"
        style={{ border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-dim)' }}
      >
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <div className="relative">
        <button onClick={() => setShowNotif((s) => !s)} className="relative p-2" style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}>
          <Bell size={16} style={{ color: 'var(--text-dim)' }} />
          {unread > 0 && (
            <span
              className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] flex items-center justify-center font-semibold"
              style={{ background: 'var(--risk-critical)', color: '#fff' }}
            >
              {unread}
            </span>
          )}
        </button>
        {showNotif && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setShowNotif(false)} />
            <div className="absolute right-0 top-full mt-1 w-80 overflow-hidden shadow-md z-40" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div className="px-3 py-2 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                <span className="text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-dim)' }}>Notifications — {city.name}</span>
                {unread > 0 && (
                  <button onClick={markAllRead} className="flex items-center gap-1 text-[10.5px]" style={{ color: 'var(--accent)' }}>
                    <CheckCheck size={12} /> Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.map((n) => {
                  const { Icon, color } = NOTIF_ICON[n.type];
                  return (
                    <button
                      key={n.id}
                      onClick={() => {
                        markRead(n.id);
                        if (n.roadId) navigate(`/road/${n.roadId}`);
                        setShowNotif(false);
                      }}
                      className="w-full text-left px-3 py-2.5 text-[12px] flex gap-2.5 items-start"
                      style={{ borderBottom: '1px solid var(--border-soft)', opacity: n.read ? 0.55 : 1 }}
                    >
                      <Icon size={14} style={{ color, marginTop: 1, flexShrink: 0 }} />
                      <span style={{ color: 'var(--text)' }}>{n.message}</span>
                    </button>
                  );
                })}
                {notifications.length === 0 && (
                  <div className="px-3 py-6 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>No notifications.</div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <CitySelector />
    </header>
  );
}
