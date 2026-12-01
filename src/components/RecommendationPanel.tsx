'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, type PitchBrief, type PitchBriefPick, type RecFeedback, type RecOutcome } from '@/lib/api';
import type { Recommendations, RecommendationItem } from '@/lib/types';
import { EmptyState } from './States';
import s from './ui.module.css';

/** Next Best Product — the most RM-facing part of the app. Shows 1–3 products, each
 *  with a reason and (for the ML engine) a propensity %. Each recommendation now
 *  carries the outcome-logging loop: the RM marks what happened (pitched / accepted /
 *  declined / not relevant), which becomes the real training label for the next model.
 *  When the derived risk/KYC gate blocks a customer, recommendations are *withheld*
 *  (not faked): the reasons show, flagged with the blocking reason. */
export function RecommendationPanel({ data, custId, layout = 'stack' }:
  { data: Recommendations; custId?: string; layout?: 'stack' | 'row' }) {
  const held = data.status !== 'ok';
  const items = held ? data.withheld : data.items;
  const row = layout === 'row';
  const blocked = data.status === 'eligibility_hold';

  // Outcomes already recorded for this customer, keyed by product.
  const [outcomes, setOutcomes] = useState<Record<string, RecOutcome>>({});
  // Pitch brief: only offered when the assistant is switched on; written on request.
  const [briefOn, setBriefOn] = useState(false);
  const [brief, setBrief] = useState<PitchBrief | null>(null);
  const [briefBusy, setBriefBusy] = useState(false);
  useEffect(() => {
    if (!custId) return;
    let live = true;
    api.askStatus(custId).then((d) => live && setBriefOn(!!d.enabled)).catch(() => {});
    return () => { live = false; };
  }, [custId]);
  const askBrief = () => {
    if (!custId || briefBusy) return;
    setBriefBusy(true);
    api.pitchBrief(custId)
      .then(setBrief)
      .catch((e) => setBrief({ enabled: true, error: e.message }))
      .finally(() => setBriefBusy(false));
  };
  const briefFor = (product: string) => brief?.picks?.find((p) => p.product === product);
  const briefError = brief?.error ? (typeof brief.error === 'string' ? brief.error : brief.error.detail ?? 'Could not write the brief.') : null;
  // With a brief, cards follow its order: lead, then also, then hold.
  const rank = { lead: 0, also: 1, hold: 2 } as const;

  useEffect(() => {
    if (!custId) return;
    let live = true;
    api.recFeedbackList(custId)
      .then((r) => { if (live) setOutcomes(Object.fromEntries((r.results as RecFeedback[]).map((f) => [f.product, f.outcome]))); })
      .catch(() => {});
    return () => { live = false; };
  }, [custId]);

  const record = useCallback(async (item: RecommendationItem, outcome: RecOutcome) => {
    if (!custId) return;
    const prev = outcomes[item.product];
    setOutcomes((o) => ({ ...o, [item.product]: outcome }));   // optimistic
    try {
      await api.recFeedbackRecord({
        cust_id: custId, product: item.product, product_name: item.product_name,
        domain: item.domain, score: item.score, rule_id: item.rule_id,
        engine_version: data.engine_version, outcome,
      });
    } catch {
      setOutcomes((o) => ({ ...o, [item.product]: prev }));    // revert on failure
    }
  }, [custId, outcomes, data.engine_version]);

  return (
    <div className={s.recPanel}>
      <div className={s.recHead}>
        {/* The engine id (ml.lgbm-v1+activity) is for support, not for an RM: it moves
            to the title's tooltip instead of sitting in the header. */}
        <span className={s.recTitle} title={`Engine: ${data.engine_version}`}>
          <svg className={s.recSpark} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8z" />
          </svg>
          Next best product
        </span>
        {briefOn && items.length > 0 && (
          <button type="button" className={s.recBriefBtn} onClick={askBrief} disabled={briefBusy}
                  title="Claude reads the customer record and these suggestions, and says which to open with and how">
            {briefBusy ? 'Writing…' : brief?.picks ? 'Rewrite brief' : 'Pitch brief'}
          </button>
        )}
      </div>
      {(brief?.summary || briefError) && (
        <div className={briefError ? s.recBriefErr : s.recBriefSummary}>
          {briefError ?? brief?.summary}
          {!briefError && <div className={s.recBriefNote}>Written by Claude from this record. It orders and explains the suggestions; it does not approve anything.</div>}
        </div>
      )}

      {held && (
        <div className={s.withheldBanner}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" style={{ flex: 'none', marginTop: 1 }}>
            <path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6A2 2 0 0 0 22 18L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
          <span>
            {blocked ? (
              <>
                <b>{data.eligibility.note ?? 'Held by the eligibility gate.'}</b>{' '}
                Generated from live product signals but blocked by the derived risk/KYC gate
                (risk {String(data.eligibility.risk_class)}, KYC {String(data.eligibility.kyc_status)}). Shown, but not cleared to pitch.
              </>
            ) : (
              <>
                <b>Held pending eligibility data.</b> Generated from live product signals, but no risk/KYC profile is available for this customer. Shown for preview, not yet cleared to pitch.
              </>
            )}
          </span>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState title="No strong cross-sell signal">
          The model and rules don’t see a confident next product for this customer right now —
          so nothing is suggested rather than a weak or generic match.
        </EmptyState>
      ) : (
        <div className={row ? s.recGrid : s.recList}>
          {[...items]
            .sort((a, b) => (briefFor(a.product) ? rank[briefFor(a.product)!.verdict] : 1)
                          - (briefFor(b.product) ? rank[briefFor(b.product)!.verdict] : 1))
            .map((item, i) => (
            <RecCard key={`${item.domain}-${item.product}`} item={item} index={i + 1} row={row}
              canLog={!!custId} outcome={outcomes[item.product]} onRecord={record} brief={briefFor(item.product)} />
          ))}
        </div>
      )}
    </div>
  );
}

const OUTCOME_OPTS: { key: RecOutcome; label: string }[] = [
  { key: 'pitched', label: 'Pitched' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'declined', label: 'Declined' },
  { key: 'not_relevant', label: 'Not relevant' },
];

function RecCard({ item, index, row, canLog, outcome, onRecord, brief }: {
  item: RecommendationItem; index: number; row: boolean;
  canLog: boolean; outcome?: RecOutcome; onRecord: (item: RecommendationItem, o: RecOutcome) => void;
  brief?: PitchBriefPick;
}) {
  const isMl = item.rule_id.startsWith('ml.');
  const v2 = isMl && item.lift != null;
  // v1 printed "18% fit" - a raw propensity with no reference point. v2 says how many
  // times the bank-wide rate this customer's chance is, which an RM can act on.
  const badge = v2 ? `${Math.round(item.lift!)}× more likely`
    : isMl && item.score !== null ? `${Math.round(item.score * 100)}% model score`
    : item.basis === 'activity' ? 'From their transactions' : 'From what they hold';
  const facts = item.evidence ?? [];
  return (
    <div className={`${s.recItem} ${row ? s.recItemTile : ''}`} style={{ animationDelay: `${index * 70}ms` }}>
      <span className={s.recIndex}>{index}</span>
      <div className={s.recMain}>
        <div className={s.recProduct}>
          {item.url ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className={s.recLink}
               title="Open the product page on hfcb.co.ke">
              {item.product_name}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </a>
          ) : item.product_name}
        </div>
        <div className={s.recBadges}>
          <span className={v2 ? s.recBadgeStrong : s.recBadge}>{badge}</span>
          <span className={s.recDomainTag}>{item.domain}</span>
        </div>
        <div className={s.recReason}>{item.reason}</div>
        {brief && (
          <div className={`${s.recBrief} ${brief.verdict === 'hold' ? s.recBriefHold : brief.verdict === 'lead' ? s.recBriefLead : ''}`}>
            <div className={s.recBriefVerdict}>
              {brief.verdict === 'lead' ? 'Open with this' : brief.verdict === 'hold' ? 'Hold for now' : 'Raise after the lead'}
            </div>
            <p className={s.recBriefWhy}>{brief.why}</p>
            {brief.verdict !== 'hold' && brief.opener && <p className={s.recBriefOpener}>“{brief.opener}”</p>}
            {brief.talking_points.length > 0 && brief.verdict !== 'hold' && (
              <ul className={s.recBriefList}>{brief.talking_points.map((t) => <li key={t}>{t}</li>)}</ul>
            )}
            {brief.check_first.length > 0 && (
              <div className={s.recBriefCheck}><b>Check first:</b> {brief.check_first.join(' · ')}</div>
            )}
          </div>
        )}
        {facts.length > 0 && (
          <div className={s.recWhy}>
            <div className={s.recWhyHead}>{v2 ? 'What points to it' : 'Evidence'}</div>
            <ul className={s.recWhyList}>
              {facts.map((e) => <li key={e}>{e}</li>)}
            </ul>
          </div>
        )}
        <div className={s.recRule}>
          {v2 ? <>Model {item.rule_id.replace('ml.', '')}, tested on later months it never saw</>
            : isMl ? <>Model {item.rule_id.replace('ml.', '')}</>
            : item.basis === 'activity' ? <>Activity rule {item.rule_id}</> : <>Holdings rule {item.rule_id}</>}
        </div>

        {canLog && (
          <div className={s.recOutcomes}>
            <span className={s.recOutcomeLabel}>{outcome ? 'Outcome' : 'Log outcome'}</span>
            {OUTCOME_OPTS.map((o) => (
              <button key={o.key}
                className={`${s.recOutcomeBtn} ${outcome === o.key ? s[`recOutcome_${o.key}`] : ''}`}
                aria-pressed={outcome === o.key}
                onClick={() => onRecord(item, o.key)}>
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
