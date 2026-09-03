import type { ReactNode } from 'react';
import type { RiskLevel } from '../data/types';

/** A row of operational metrics separated by thin dividers — not cards. */
export function MetricRow({ items }: { items: { label: string; value: string; accent?: string; sub?: string }[] }) {
  return (
    <div
      className="grid"
      style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)`, border: '1px solid var(--border)', background: 'var(--surface)' }}
    >
      {items.map((item, i) => (
        <div key={item.label} className="px-4 py-3" style={{ borderLeft: i > 0 ? '1px solid var(--border-soft)' : undefined }}>
          <div className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--text-faint)', letterSpacing: '0.04em' }}>{item.label}</div>
          <div className="text-[22px] font-semibold mt-1" style={{ color: item.accent || 'var(--text)' }}>{item.value}</div>
          {item.sub && <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{item.sub}</div>}
        </div>
      ))}
    </div>
  );
}

const RISK_COLORS: Record<RiskLevel, string> = {
  CRITICAL: 'var(--risk-critical)',
  HIGH: 'var(--risk-high)',
  MODERATE: 'var(--risk-moderate)',
  LOW: 'var(--risk-low)',
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const color = RISK_COLORS[risk];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-1.5 py-0.5 text-[11px] font-semibold"
      style={{ color, borderLeft: `3px solid ${color}`, paddingLeft: 6 }}
    >
      {risk}
    </span>
  );
}

export function DeptBadge({ dept, color }: { dept: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--text-dim)' }}>
      <span className="w-2 h-2 shrink-0" style={{ background: color }} />
      {dept}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Planned: 'var(--text-faint)',
    'Pending Approval': 'var(--risk-moderate)',
    Active: 'var(--accent)',
    Coordinated: 'var(--risk-low)',
    Completed: 'var(--text-faint)',
    Emergency: 'var(--risk-critical)',
    'Awaiting Coordination': 'var(--risk-moderate)',
    'Coordination Approved': 'var(--risk-low)',
    Rejected: 'var(--risk-critical)',
  };
  const color = map[status] || 'var(--text-dim)';
  return (
    <span className="text-[11px] font-medium inline-flex items-center gap-1.5" style={{ color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {status}
    </span>
  );
}

export function Panel({ title, right, children, className = '', bare = false }: { title?: string; right?: ReactNode; children: ReactNode; className?: string; bare?: boolean }) {
  return (
    <div className={className} style={bare ? undefined : { background: 'var(--surface)', border: '1px solid var(--border)' }}>
      {title && (
        <div className="px-4 py-2.5 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-dim)', letterSpacing: '0.03em' }}>{title}</h3>
          {right}
        </div>
      )}
      <div className={bare ? '' : 'p-4'}>{children}</div>
    </div>
  );
}

export function Button({ children, onClick, variant = 'primary', size = 'md', disabled, type = 'button' }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; size?: 'sm' | 'md'; disabled?: boolean; type?: 'button' | 'submit';
}) {
  const styles: Record<string, { bg: string; color: string; border: string }> = {
    primary: { bg: 'var(--accent)', color: '#FFFFFF', border: 'var(--accent)' },
    secondary: { bg: 'var(--surface)', color: 'var(--text)', border: 'var(--border)' },
    danger: { bg: '#FFFFFF', color: 'var(--risk-critical)', border: 'var(--risk-critical)' },
    ghost: { bg: 'transparent', color: 'var(--text-dim)', border: 'var(--border)' },
  };
  const s = styles[variant];
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`font-medium transition-opacity disabled:opacity-40 disabled:cursor-not-allowed ${size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[13px]'}`}
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      {children}
    </button>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="py-10 text-center">
      <div className="text-[13px] font-medium" style={{ color: 'var(--text-dim)' }}>{title}</div>
      {hint && <div className="text-[12px] mt-1" style={{ color: 'var(--text-faint)' }}>{hint}</div>}
    </div>
  );
}
