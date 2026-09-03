import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  Map,
  FileInput,
  AlertTriangle,
  FolderKanban,
  History,
  Layers3,
  FlaskConical,
  BarChart3,
  Siren,
} from 'lucide-react';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/map', label: 'Infrastructure Map', icon: Map },
  { to: '/requests', label: 'Excavation Requests', icon: FileInput },
  { to: '/conflicts', label: 'Conflict Center', icon: AlertTriangle },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/history', label: 'Road History', icon: History },
  { to: '/underground', label: 'Underground View', icon: Layers3 },
  { to: '/simulator', label: 'What-If Simulator', icon: FlaskConical },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/emergency', label: 'Emergency Mode', icon: Siren, danger: true },
];

export default function Sidebar() {
  return (
    <aside className="w-[232px] shrink-0 h-screen sticky top-0 flex flex-col" style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}>
      <div className="px-4 pt-5 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="text-[14px] font-semibold tracking-tight" style={{ color: 'var(--text)' }}>UNDERGROUND ONE</div>
        <p className="mt-1 text-[11.5px] leading-snug" style={{ color: 'var(--text-faint)' }}>
          Municipal Infrastructure Coordination
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto py-2 px-2">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className="flex items-center gap-2.5 px-3 py-[7px] text-[13px] mb-0.5 transition-colors"
            style={({ isActive }) => ({
              background: isActive ? 'var(--accent-soft)' : 'transparent',
              color: isActive ? 'var(--accent-strong)' : 'var(--text-dim)',
              fontWeight: isActive ? 600 : 400,
              borderLeft: isActive ? `2px solid ${item.danger ? 'var(--risk-critical)' : 'var(--accent)'}` : '2px solid transparent',
            })}
          >
            <item.icon size={15} strokeWidth={2} style={{ color: item.danger ? 'var(--risk-critical)' : undefined }} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
