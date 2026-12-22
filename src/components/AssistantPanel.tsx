import { useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import { answerQuestion } from '../lib/assistant';

const SUGGESTIONS = [
  'Why is Road 42 high risk?',
  'Which roads have been excavated repeatedly?',
  'Which projects should be coordinated this month?',
  'Which utilities are underneath Road 31?',
];

interface Msg { role: 'user' | 'assistant'; text: string }

export default function AssistantPanel() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: 'assistant', text: 'I\'m a rule-based demo assistant. I can summarize the generated roads, projects and modelled conflicts; I do not access live municipal systems or verified utility locations.' },
  ]);
  const { conflicts, cityId, city } = useAppStore();

  function ask(q: string) {
    if (!q.trim()) return;
    const answer = answerQuestion(q, conflicts, cityId, city.name);
    setMsgs((m) => [...m, { role: 'user', text: q }, { role: 'assistant', text: answer }]);
    setInput('');
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 w-12 h-12 rounded-full flex items-center justify-center shadow-md z-40"
          style={{ background: 'var(--accent)' }}
        >
          <MessageCircle size={20} color="#FFFFFF" />
        </button>
      )}
      {open && (
        <div
          className="fixed bottom-5 right-5 w-[340px] h-[440px] flex flex-col z-40 shadow-md"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center justify-between px-3.5 py-3" style={{ borderBottom: '1px solid var(--border-soft)' }}>
            <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>Infrastructure Assistant · Rule-based demo</span>
            <button onClick={() => setOpen(false)}><X size={16} style={{ color: 'var(--text-faint)' }} /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
            {msgs.map((m, i) => (
              <div
                key={i}
                className="text-[12.5px] px-3 py-2 rounded-[6px] max-w-[85%]"
                style={{
                  background: m.role === 'user' ? 'var(--accent)' : 'var(--surface-2)',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--text)',
                  marginLeft: m.role === 'user' ? 'auto' : 0,
                }}
              >
                {m.text}
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="space-y-1.5 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="w-full text-left text-[11.5px] px-2.5 py-1.5 rounded-[4px]" style={{ background: 'var(--surface-2)', color: 'var(--text-dim)' }}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); ask(input); }}
            className="flex items-center gap-2 p-2.5"
            style={{ borderTop: '1px solid var(--border-soft)' }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about roads, conflicts…"
              className="flex-1 px-2.5 py-1.5 text-[12.5px] rounded-[4px] outline-none"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
            <button type="submit" className="p-1.5 rounded-[4px]" style={{ background: 'var(--accent)' }}>
              <Send size={14} color="#FFFFFF" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
