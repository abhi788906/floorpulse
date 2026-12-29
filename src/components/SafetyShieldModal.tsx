import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Lock,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  advanceSafetyCaseStatus,
  createSafetyReport,
  type SafetyCategory,
  type SafetyReportReceipt,
} from '../engine/mindmapAndSafety';
import { useFloorPulse } from '../state/FloorPulseStore';

const CATEGORIES: Array<{ id: SafetyCategory; label: string; desc: string }> = [
  {
    id: 'HARASSMENT_OR_DISRESPECT',
    label: 'Harassment / Workplace Disrespect',
    desc: 'Direct confidential routing to Ethics & POSH Committee.',
  },
  {
    id: 'UNSAFE_COMMUTE',
    label: 'Unsafe Cab / Commute Incident',
    desc: 'Immediate escalation to 24x7 Transport & Campus Security.',
  },
  {
    id: 'BURNOUT_OR_COERCION',
    label: 'Unfair Workload / Off-Hours Coercion',
    desc: 'Protected HR & People Ops review with zero retaliation.',
  },
  {
    id: 'FACILITY_SAFETY',
    label: 'Office Facility / Physical Hazard',
    desc: 'Rapid response to Floor 4 Facilities & Safety Marshal.',
  },
];

export const SafetyShieldPanel: React.FC = () => {
  const {
    theme,
    session,
    activePersona,
    setActivePersona,
    safetyReports,
    addSafetyReport,
    updateSafetyReportStatus,
  } = useFloorPulse();
  const [category, setCategory] = useState<SafetyCategory>('HARASSMENT_OR_DISRESPECT');
  const [jurisdiction, setJurisdiction] = useState<'IN_POSH' | 'US_EEOC' | 'EU_GDPR'>('IN_POSH');
  const [anonymous, setAnonymous] = useState(true);
  const [summary, setSummary] = useState('');
  const [receipt, setReceipt] = useState<SafetyReportReceipt | null>(null);

  const jurisdictionCopy: Record<'IN_POSH' | 'US_EEOC' | 'EU_GDPR', string> = {
    IN_POSH:
      'India (PoSH Act 2013): Formal Internal Committee (IC) inquiries require submitting a signed written complaint directly to your IC within 3 months. Use this receipt as your timestamped confidential triage draft.',
    US_EEOC:
      'United States (EEOC / Title VII): FloorPulse provides confidential internal triage and non-retaliation audit logging; it does not replace formal HR/EEOC filing deadlines.',
    EU_GDPR:
      'EU / UK (GDPR Art. 6 & 9 + Whistleblowing Directive): Case metadata is minimized, isolated via PostgreSQL 17 RLS, and scheduled for purge 90 days after final resolution.',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    const created = createSafetyReport({
      category,
      summary,
      anonymous,
      reporterName: session.userName,
    });
    addSafetyReport(created);
    setReceipt(created);
    setSummary('');
  };

  const isDark = theme === 'dark';

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Confidential Reporting Form */}
      <div className="lg:col-span-7 min-w-0 fp-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-cyan-500/15 border border-cyan-500/35">
              <ShieldAlert className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg">
                Confidential Workplace Safety &amp; Harassment Shield
              </h2>
              <p className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                Anonymous by default &middot; Owner-scoped Amplify privacy (<code className="font-mono">allow.owner()</code>)
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border text-[11px]" style={{ borderColor: 'var(--fp-border)' }}>
            {(['EMPLOYEE', 'ETHICS_DESK'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setActivePersona(role)}
                className="fp-btn px-2.5 py-1 rounded-md font-semibold"
                style={{
                  background: activePersona === role ? 'var(--fp-accent-soft)' : 'transparent',
                  color: activePersona === role ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                }}
              >
                {role === 'EMPLOYEE' ? 'Reporter View' : 'Ethics Desk View'}
              </button>
            ))}
          </div>
        </div>

        {receipt ? (
          <div className="p-5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-display font-bold text-base">
              <CheckCircle2 className="h-5 w-5" />
              Confidential Report Logged Securely
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span style={{ color: 'var(--fp-text-muted)' }}>Case Receipt ID:</span>{' '}
                <strong className="font-mono">{receipt.caseId}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--fp-text-muted)' }}>Reporter Identity:</span>{' '}
                <strong>{receipt.reporterLabel}</strong>
              </div>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
              {jurisdictionCopy[jurisdiction]} Resolved cases follow a 90-day post-resolution
              retention policy, and every EthicsDesk access is recorded in an append-only
              <code className="font-mono"> safety_audit_log</code>.
            </p>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="fp-btn px-4 py-2 rounded-xl text-xs font-semibold border"
              style={{ borderColor: 'var(--fp-border)' }}
            >
              Submit Another Confidential Note
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-2.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className="fp-btn text-left p-3.5 rounded-xl border space-y-1"
                    style={{
                      background: active ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    }}
                  >
                    <div className="text-xs font-bold">{cat.label}</div>
                    <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                      {cat.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Anonymous-by-default toggle */}
            <label
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.65)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <EyeOff className="h-4 w-4 text-cyan-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Submit Anonymously (Recommended)</div>
                  <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                    Strips your name &amp; desk ID before saving — only you see your case receipt.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <div className="space-y-1.5">
              <label htmlFor="safety-summary" className="text-xs font-semibold">
                What happened? (Date, zone, or details you feel safe sharing)
              </label>
              <textarea
                id="safety-summary"
                rows={4}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe the incident or concern confidentially..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span style={{ color: 'var(--fp-text-muted)' }}>Jurisdiction guidance:</span>
              <div className="inline-flex gap-1">
                {(
                  [
                    ['IN_POSH', 'India (PoSH)'],
                    ['US_EEOC', 'US (EEOC)'],
                    ['EU_GDPR', 'EU/UK (GDPR)'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setJurisdiction(code)}
                    className="fp-btn px-2 py-0.5 rounded-md border font-mono"
                    style={{
                      background: jurisdiction === code ? 'var(--fp-accent-soft)' : 'transparent',
                      borderColor: jurisdiction === code ? 'var(--fp-cyan)' : 'var(--fp-border)',
                      color: jurisdiction === code ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
              {jurisdictionCopy[jurisdiction]}
            </p>

            <button
              type="submit"
              className="fp-btn fp-pill-cta w-full py-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <Lock className="h-4 w-4" />
              Encrypt &amp; Submit Confidentially
            </button>
          </form>
        )}
      </div>

      {/* Right: Zero-Trust Privacy Architecture & 24x7 Helplines */}
      <div className="lg:col-span-5 min-w-0 space-y-4">
        <div className="fp-card p-5 space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            How FloorPulse Protects Reporters
          </div>
          <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
            <li>
              &bull; <strong style={{ color: 'var(--fp-text)' }}>PostgreSQL 17 Kernel RLS:</strong>{' '}
              <code>public.safety_reports</code> restricts reads to <code>owner_id = auth.uid()</code>{' '}
              and verified <code>ethics_desk_reviewers</code> — peers and floor managers receive 0 rows.
            </li>
            <li>
              &bull; <strong style={{ color: 'var(--fp-text)' }}>Append-Only Access Audit &amp; 90-Day Retention:</strong>{' '}
              Every EthicsDesk inspection logs to <code>safety_audit_log</code>; resolved cases are
              purged after 90 days. Note: authenticated sessions prevent spam while stripping
              display names from exported case views.
            </li>
            <li>
              &bull; <strong style={{ color: 'var(--fp-text)' }}>Zero Off-Campus Tracking:</strong>{' '}
              Filing a report never activates GPS or Wi-Fi presence tracking.
            </li>
          </ul>
        </div>

        <div className="fp-card p-5 space-y-2.5">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <PhoneCall className="h-4 w-4 text-cyan-400" />
            Immediate 24x7 Escalation Contacts
          </div>
          <div className="text-xs space-y-1.5 font-mono" style={{ color: 'var(--fp-text-muted)' }}>
            <div>Ethics &amp; POSH Desk: +91-80-4000-9922</div>
            <div>Campus Security &amp; Cab Marshal: +91-80-4000-9911</div>
            <div>Employee Assistance &amp; Counseling: 1800-102-SAFE</div>
          </div>
        </div>

        {safetyReports.length > 0 && (
          <div className="fp-card p-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono uppercase" style={{ color: 'var(--fp-text-muted)' }}>
              <span>
                {activePersona === 'ETHICS_DESK'
                  ? `Ethics Anonymized Queue (${safetyReports.length})`
                  : `Your Private Case Receipts (${safetyReports.length})`}
              </span>
              <span className="text-emerald-400">allow.owner()</span>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {safetyReports.map((rep) => {
                const statusColor =
                  rep.resolutionStatus === 'RESOLVED'
                    ? '#34d399'
                    : rep.resolutionStatus === 'INVESTIGATING'
                      ? '#fbbf24'
                      : '#38bdf8';
                return (
                  <div
                    key={rep.caseId}
                    className="p-3 rounded-xl border text-xs space-y-1.5"
                    style={{ borderColor: 'var(--fp-border)' }}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <strong style={{ color: 'var(--fp-cyan)' }}>{rep.caseId}</strong>
                      <span className="text-[10px] font-bold" style={{ color: statusColor }}>
                        {rep.resolutionStatus}
                      </span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                      {rep.reporterLabel} &middot; {rep.category.replace(/_/g, ' ')}
                    </div>
                    {activePersona === 'ETHICS_DESK' && rep.resolutionStatus !== 'RESOLVED' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSafetyReportStatus(
                            rep.caseId,
                            advanceSafetyCaseStatus(rep.resolutionStatus),
                          )
                        }
                        className="fp-btn mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
                        style={{ borderColor: 'rgba(34, 211, 238, 0.4)', color: 'var(--fp-cyan)' }}
                      >
                        Advance to {advanceSafetyCaseStatus(rep.resolutionStatus)}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
