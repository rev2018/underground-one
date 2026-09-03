import { useMemo, useState } from 'react';
import { MapPin, ChevronDown, Search } from 'lucide-react';
import { useAppStore } from '../store/AppStore';

export default function CitySelector() {
  const { city, cities, setCityId } = useAppStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const filtered = useMemo(
    () => cities.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())),
    [cities, q],
  );

  function choose(id: string) {
    setCityId(id);
    setOpen(false);
    setQ('');
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-2.5 py-[7px] text-[12.5px]"
        style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
      >
        <MapPin size={13} style={{ color: 'var(--accent)' }} />
        <span className="font-medium">{city.name}</span>
        <span style={{ color: 'var(--text-faint)' }}>, Rajasthan</span>
        <ChevronDown size={13} style={{ color: 'var(--text-faint)' }} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 top-full mt-1 w-64 overflow-hidden shadow-md z-40"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div className="p-2" style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface-2)' }}>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }} />
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search cities…"
                  className="w-full pl-7 pr-2 py-1.5 text-[12.5px] outline-none"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
                />
              </div>
            </div>
            <div className="px-3 pt-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-faint)' }}>
              Rajasthan
            </div>
            <div className="max-h-64 overflow-y-auto pb-1.5">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => choose(c.id)}
                  className="w-full text-left px-3 py-1.5 text-[12.5px] flex items-center justify-between hover:bg-[var(--surface-2)]"
                  style={{ color: c.id === city.id ? 'var(--accent-strong)' : 'var(--text)', fontWeight: c.id === city.id ? 600 : 400 }}
                >
                  {c.name}
                  {c.id === city.id && <span className="text-[10px] font-medium" style={{ color: 'var(--accent)' }}>CURRENT</span>}
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-3 text-[12px]" style={{ color: 'var(--text-faint)' }}>No matching city.</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
