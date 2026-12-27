import React, { useState } from 'react';
import { CheckCircle2, LogOut, RotateCcw, ShieldCheck, User, X } from 'lucide-react';
import { CAMPUS_FLOORS, type FloorId } from '../data/officeFloorplan';
import { isValidCorporateEmail } from '../services/persistence';
import { useFloorPulse } from '../state/FloorPulseStore';

interface AuthAccountModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthAccountModal: React.FC<AuthAccountModalProps> = ({ open, onClose }) => {
  const {
    theme,
    session,
    userFloor,
    signInProfile,
    signOutToSandbox,
    resetDemoState,
  } = useFloorPulse();

  const [userName, setUserName] = useState(session.userName);
  const [email, setEmail] = useState(session.email);
  const [roleTitle, setRoleTitle] = useState(session.roleTitle);
  const [floor, setFloor] = useState<FloorId>(userFloor);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) {
      setError('Please enter your display name.');
      return;
    }
    if (!isValidCorporateEmail(email)) {
      setError('Please enter a valid corporate email address.');
      return;
    }
    setError(null);
    signInProfile({ userName, email, roleTitle, floor });
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 900);
  };

  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'rgba(5, 8, 20, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Account and AWS Amplify profile settings"
    >
      <div className="fp-card w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-cyan-500/15 border border-cyan-500/35">
              <User className="h-4 w-4 text-cyan-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">
                {session.mode === 'AMPLIFY_AUTH' ? 'Workspace Profile' : 'Sign In / Customize Profile'}
              </h2>
              <p className="text-[11px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                {session.mode === 'AMPLIFY_AUTH'
                  ? 'Signed in · Persisted & synced across tabs'
                  : 'Guest Sandbox · Persisted locally & synced'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="fp-btn h-8 w-8 rounded-full border flex items-center justify-center"
            style={{ borderColor: 'var(--fp-border)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="fp-prof-name" className="text-xs font-semibold">
              Full Name
            </label>
            <input
              id="fp-prof-name"
              type="text"
              required
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="fp-prof-email" className="text-xs font-semibold">
              Corporate Email (Cognito Identity)
            </label>
            <input
              id="fp-prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none font-mono"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="fp-prof-role" className="text-xs font-semibold">
                Role Title
              </label>
              <input
                id="fp-prof-role"
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="fp-prof-floor" className="text-xs font-semibold">
                Home Floor
              </label>
              <select
                id="fp-prof-floor"
                value={floor}
                onChange={(e) => setFloor(e.target.value as FloorId)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              >
                {CAMPUS_FLOORS.map((fl) => (
                  <option key={fl.id} value={fl.id}>
                    {fl.label} ({fl.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          {savedNotice && (
            <div className="text-xs text-emerald-400 inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4" /> Profile saved &amp; synced across tabs!
            </div>
          )}

          <button
            type="submit"
            className="fp-btn fp-pill-cta w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="h-4 w-4" />
            Save Profile &amp; Sync Workspace
          </button>
        </form>

        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--fp-border)' }}
        >
          {session.mode === 'AMPLIFY_AUTH' ? (
            <button
              type="button"
              onClick={() => {
                signOutToSandbox();
                onClose();
              }}
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border"
              style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
            >
              <LogOut className="h-3.5 w-3.5" /> Switch to Guest
            </button>
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
              Zero passwords stored locally
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              resetDemoState();
              onClose();
            }}
            className="fp-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border"
            style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
};
