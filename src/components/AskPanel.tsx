'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import s from './ask.module.css';

/** Section names the assistant cites in brackets (backend c360/assistant.py SYSTEM).
 *  A bracket naming one becomes a source chip; anything else stays as text. */
const SECTIONS = ['Products', 'Loans in detail', 'Repayment track record', 'Digital loans',
  'Facilities', 'Activity', 'Profile', 'Revenue', 'Cash flow'];
const SECTION_RE = new RegExp(`\\((${SECTIONS.map((x) => x.replace(/ /g, '\\s')).join('|')})\\)`, 'g');

const SUGGESTED: { q: string; icon: ReactNode }[] = [
  { q: 'Brief me before I meet this customer.', icon: <path d="M4 5h16M4 10h16M4 15h10M4 20h7" /> },
  { q: 'How have they repaid their loans this year?', icon: <path d="M3 17l5-5 4 4 8-8M15 8h5v5" /> },
  { q: 'What does the bank earn from them, and is it rising?', icon: <path d="M12 3v18M17 7H9.5a3 3 0 000 6h5a3 3 0 010 6H6" /> },
  { q: 'What do their transactions say they need?', icon: <path d="M3 12h4l3-8 4 16 3-8h4" /> },
];

type Turn = { q: string; text?: string; error?: string; truncated?: boolean };

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
       strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Sparkle = () => (
  <Icon>
    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
    <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
  </Icon>
);

/** Ask C360 - a question about this customer, answered from their record only
 *  (backend c360/assistant.py). A launcher sits bottom-right on every customer page;
 *  it opens a full-height panel. Renders nothing until the server switches the
 *  assistant on. Keyed by customer where it is used, so a new customer starts clean. */
export function AskPanel({ custId, customerName }: { custId: string; customerName?: string | null }) {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    api.askStatus(custId).then((d) => live && setEnabled(!!d.enabled)).catch(() => live && setEnabled(false));
    return () => { live = false; };
  }, [custId]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [turns, busy]);

  // The composer grows with the question, up to its max-height.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [q, open]);

  if (!enabled) return null;

  const ask = (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setQ('');
    setTurns((t) => [...t, { q: text }]);
    const settle = (turn: Turn) => setTurns((t) => [...t.slice(0, -1), turn]);
    api.ask(custId, text)
      .then((d) => settle({
        q: text, text: d.answer, truncated: d.truncated,
        error: d.answer ? undefined : typeof d.error === 'string' ? d.error : d.error?.detail ?? 'No answer came back.',
      }))
      .catch((e) => settle({ q: text, error: e.message }))
      .finally(() => { setBusy(false); inputRef.current?.focus(); });
  };

  return (
    <>
      {!open && (
        <button type="button" className={s.launcher} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className={s.launcherMark}><span className={s.launcherIcon}><Sparkle /></span></span>
          <span className={s.launcherLabel}>Ask C360</span>
        </button>
      )}
      {open && (
        <>
          <div className={s.scrim} onClick={() => setOpen(false)} aria-hidden="true" />
          <section className={s.panel} role="dialog" aria-modal="true" aria-label="Ask C360">
            <header className={s.head}>
              <div className={s.mark}><span className={s.markIcon}><Sparkle /></span></div>
              <div className={s.headText}>
                <div className={s.title}>Ask C360</div>
                <div className={s.who}>{customerName ? `${customerName} · ` : ''}Customer {custId}</div>
              </div>
              <div className={s.headActions}>
                {turns.length > 0 && !busy && (
                  <button type="button" className={s.iconBtn} onClick={() => setTurns([])}
                          aria-label="New conversation" title="New conversation">
                    <Icon><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5" /></Icon>
                  </button>
                )}
                <button type="button" className={s.iconBtn} onClick={() => setOpen(false)} aria-label="Close" title="Close">
                  <Icon><path d="M18 6L6 18M6 6l12 12" /></Icon>
                </button>
              </div>
            </header>

            <div className={s.notice}>
              <Icon><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></Icon>
              <span>Answers use only this customer&apos;s Customer 360 record. Each figure is tagged with its
                section, so check it there. Ask C360 does not decide eligibility or loan limits.</span>
            </div>

            <div className={s.body}>
              {turns.length === 0 && (
                <div className={s.empty}>
                  <div className={s.emptyTitle}>What do you want to know?</div>
                  <div className={s.emptySub}>Start with one of these, or type your own question below.</div>
                  <div className={s.suggestions}>
                    {SUGGESTED.map((x) => (
                      <button key={x.q} type="button" className={s.suggestion} onClick={() => ask(x.q)}>
                        <span className={s.sugIcon}><Icon>{x.icon}</Icon></span>
                        {x.q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {turns.map((t, i) => (
                <Fragment key={i}>
                  <div className={s.q}>{t.q}</div>
                  <div className={s.aRow}>
                    <div className={s.avatar}><Sparkle /></div>
                    {t.text ? <Answer text={t.text} truncated={t.truncated} />
                      : t.error ? <div className={s.error} role="alert">{t.error}</div>
                      : (
                        <div className={s.typing} aria-live="polite">
                          <span className={s.dots}><i /><i /><i /></span>Reading the record…
                        </div>
                      )}
                  </div>
                </Fragment>
              ))}
              <div ref={endRef} />
            </div>

            <div className={s.foot}>
              <form className={s.form} onSubmit={(e) => { e.preventDefault(); ask(q); }}>
                <textarea ref={inputRef} className={s.input} rows={1} value={q} maxLength={500} disabled={busy}
                          onChange={(e) => setQ(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q); } }}
                          placeholder="Ask about this customer…"
                          aria-label="Question about this customer" />
                <button type="submit" className={s.send} disabled={busy || !q.trim()} aria-label="Ask">
                  <Icon><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
                </button>
              </form>
              <div className={s.hint}>
                <span className={s.hintKeys}>Enter to send · Shift+Enter for a new line · Esc to close</span>
                <span>{q.length > 400 ? `${500 - q.length} characters left` : ''}</span>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}

/** One answer card: the text, then the sections it cited and a copy button. */
function Answer({ text, truncated }: { text: string; truncated?: boolean }) {
  const [copied, setCopied] = useState(false);
  const cited = SECTIONS.filter((x) => text.includes(`(${x})`));
  const copy = () => {
    try {
      navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); },
        () => undefined);
    } catch { /* clipboard blocked - nothing to do */ }
  };
  return (
    <div className={s.card}>
      <div className={s.a}><Markdown text={text} /></div>
      <div className={s.cardFoot}>
        {cited.length > 0 && (
          <div className={s.sources}>
            <span>Sources</span>
            {cited.map((x) => <span key={x} className={s.chip}>{x}</span>)}
          </div>
        )}
        {truncated && <span className={s.warn}>Answer was cut short.</span>}
        <button type="button" className={s.copy} onClick={copy}>
          <Icon><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 012-2h10" /></Icon>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

/** The small Markdown the assistant writes - paragraphs, "- " and "1. " lists,
 *  "#" headings and **bold** - turned into elements. Built from text, never injected
 *  as HTML, so nothing in an answer can run as markup. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(' '))}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const num = line.match(/^\d+[.)]\s+(.*)$/);
    const head = line.match(/^#{1,4}\s+(.*)$/);
    if (!line) { flushPara(); flushList(); continue; }
    if (head) { flushPara(); flushList(); blocks.push(<div key={blocks.length} className={s.aHead}>{inline(head[1])}</div>); continue; }
    if (bullet || num) {
      flushPara();
      const ordered = !!num;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet ?? num)![1]);
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
}

/** **bold** and (Section) source chips inside a line. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).forEach((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      out.push(<strong key={i}>{chips(part.slice(2, -2), `${i}`)}</strong>);
    } else {
      out.push(<Fragment key={i}>{chips(part, `${i}`)}</Fragment>);
    }
  });
  return out;
}

function chips(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(SECTION_RE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<span key={`${key}-${m.index}`} className={s.chip}>{m[1]}</span>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
