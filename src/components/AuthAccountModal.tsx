import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  RotateCcw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { CAMPUS_FLOORS, type FloorId } from '../data/officeFloorplan';
import { isValidCorporateEmail } from '../services/persistence';
import {
  cognitoConfirmSignUp,
  cognitoSignIn,
  cognitoSignOut,
  cognitoSignUp,
  isCognitoConfigured,
  validateCognitoPassword,
} from '../services/cognitoAuth';
import {
  gen3MarkLoggedOut,
  gen3SignInEmail,
  gen3SignInOrSignUpJudge,
  gen3SignOut,
  gen3SignUpEmail,
  gen3UpsertPresence,
  isAmplifyGen3Configured,
} from '../services/amplifyGen3Client';
import { useFloorPulse } from '../state/FloorPulseStore';

interface AuthAccountModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthModeTab = 'SIGN_IN' | 'SIGN_UP' | 'CONFIRM' | 'PROFILE';

export const AuthAccountModal: React.FC<AuthAccountModalProps> = ({ open, onClose }) => {
  const {
    theme,
    session,
    activeTab,
    setActiveTab,
    userFloor,
    signInProfile,
    signOutToSandbox,
    resetDemoState,
  } = useFloorPulse();

  const cognitoReady = isCognitoConfigured();
  const gen3Ready = isAmplifyGen3Configured();
  const authReady = gen3Ready || cognitoReady;

  const [tab, setTab] = useState<AuthModeTab>(
    session.mode === 'AMPLIFY_AUTH' ? 'PROFILE' : authReady ? 'SIGN_IN' : 'PROFILE',
  );
  const [userName, setUserName] = useState(session.userName);
  const [email, setEmail] = useState(session.mode === 'AMPLIFY_AUTH' ? session.email : '');
  const [password, setPassword] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [roleTitle, setRoleTitle] = useState(session.roleTitle);
  const [floor, setFloor] = useState<FloorId>(userFloor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Sync form fields with active session whenever modal opens or persona switches
  useEffect(() => {
    if (!open) return;
    setUserName(session.userName);
    setEmail(session.mode === 'AMPLIFY_AUTH' ? session.email : '');
    setRoleTitle(session.roleTitle);
    setFloor(userFloor);
    setError(null);
    setNotice(null);
  }, [open, session.userName, session.email, session.roleTitle, session.mode, userFloor]);

  // Close modal on Escape key
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const finishAuthAndClose = () => {
    setPassword('');
    setConfirmCode('');
    if (activeTab === 'home') {
      setActiveTab('map');
    }
    onClose();
  };

  const handleJudgeQuickSignIn = async (persona: 'ARJUN' | 'PRIYA') => {
    setError(null);
    setNotice(null);
    setBusy(true);
    const judgeProfile =
      persona === 'ARJUN'
        ? {
            userName: 'Arjun Mehta',
            email: 'arjun.judge@floorpulse.demo',
            roleTitle: 'Senior Cloud Engineer',
            floor: 'F4' as FloorId,
          }
        : {
            userName: 'Priya Nair',
            email: 'priya.judge@floorpulse.demo',
            roleTitle: 'Principal Cloud Architect',
            floor: 'F4' as FloorId,
          };
    try {
      if (gen3Ready) {
        const res = await Promise.race([
          gen3SignInOrSignUpJudge(
            judgeProfile.email,
            'FloorPulseJudge#2027',
            judgeProfile.userName,
          ),
          new Promise<{ user: null; error: string }>((resolve) =>
            window.setTimeout(() => resolve({ user: null, error: 'Backend waking up — switched to instant sandbox.' }), 6000),
          ),
        ]);
        if (!res.error) {
          // Best-effort live Postgres presence sync — never blocks modal close
          void gen3UpsertPresence({
            display_name: judgeProfile.userName,
            role_title: judgeProfile.roleTitle,
            floor: 4,
            desk_x: persona === 'ARJUN' ? 14 : 6,
            desk_y: persona === 'ARJUN' ? 6 : 4,
            aura: 'OPEN',
            in_campus: true,
          }).catch(() => {});
        }
      }
      // Always let the judge enter the workspace cleanly even if the backend is cold-starting
      signInProfile(judgeProfile);
      finishAuthAndClose();
    } catch {
      signInProfile(judgeProfile);
      finishAuthAndClose();
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const handleCognitoSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!userName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidCorporateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    const pwErr = validateCognitoPassword(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    setBusy(true);
    try {
      if (gen3Ready) {
        const res = await gen3SignUpEmail(email, password, userName);
        if (res.error) {
          setError(res.error);
          return;
        }
        signInProfile({
          userName: res.user?.name || userName,
          email: res.user?.email || email,
          roleTitle,
          floor,
        });
        finishAuthAndClose();
        return;
      }
      await cognitoSignUp({ email, password, fullName: userName });
      setNotice('Verification code sent to your email! Enter the 6-digit code below.');
      setTab('CONFIRM');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-up failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleCognitoConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await cognitoConfirmSignUp({ email, code: confirmCode });
      const signedIn = await cognitoSignIn({ email, password });
      signInProfile({
        userName: signedIn.fullName || userName,
        email: signedIn.email,
        roleTitle,
        floor,
      });
      finishAuthAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleCognitoSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!isValidCorporateEmail(email) || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      if (gen3Ready) {
        const res = await gen3SignInEmail(email, password);
        if (res.error) {
          setError(res.error);
          return;
        }
        signInProfile({
          userName: res.user?.name || userName || email.split('@')[0],
          email: res.user?.email || email,
          roleTitle,
          floor,
        });
        finishAuthAndClose();
        return;
      }
      const signedIn = await cognitoSignIn({ email, password });
      signInProfile({
        userName: signedIn.fullName,
        email: signedIn.email,
        roleTitle,
        floor,
      });
      finishAuthAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect email or password.');
    } finally {
      setBusy(false);
    }
  };

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) {
      setError('Please enter your display name.');
      return;
    }
    const validEmail = email.trim() || session.email;
    if (!isValidCorporateEmail(validEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    signInProfile({ userName, email: validEmail, roleTitle, floor });
    finishAuthAndClose();
  };

  const handleSignOut = async () => {
    // Mark presence as LOGGED_OUT so teammates see dimmed ghost for 3 minutes before Postgres RLS removes it
    await gen3MarkLoggedOut().catch(() => {});
    await Promise.allSettled([gen3SignOut(), cognitoSignOut()]);
    signOutToSandbox();
    setPassword('');
    onClose();
  };

  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'rgba(5, 8, 20, 0.80)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sign In and Workspace Profile"
      onClick={onClose}
    >
      <div className="fp-card w-full max-w-md p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-cyan-500/15 border border-cyan-500/35">
              <User className="h-4 w-4 text-cyan-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">
                {session.mode === 'AMPLIFY_AUTH'
                  ? gen3Ready
                    ? 'Amplify Gen 3 Account'
                    : 'Amazon Cognito Account'
                  : 'Sign In or Create Account'}
              </h2>
              <p className="text-[11px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                {gen3Ready
                  ? 'AWS Amplify Gen 3 · Better Auth + Postgres 17 RLS'
                  : cognitoReady
                    ? 'Amazon Cognito SRP Auth · ap-south-1'
                    : 'Local Sandbox Mode · Live Auth on Amplify'}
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

        {/* Collapsible 1-Click Judge Mode (keeps employee sign-in clean while giving reviewers instant access) */}
        <details
          open
          className="rounded-xl border p-3.5 space-y-2.5"
          style={{
            borderColor: 'rgba(34, 211, 238, 0.32)',
            background: isDark ? 'rgba(14, 24, 46, 0.72)' : '#f0f9ff',
          }}
        >
          <summary className="cursor-pointer list-none flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-cyan-400">
              Reviewing for Hackathon? · 1-Click Judge Mode
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                resetDemoState();
                setNotice('Demo state reset cleanly.');
              }}
              className="fp-btn inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-cyan-300"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </summary>
          <p className="text-[11px] pt-1" style={{ color: 'var(--fp-text-muted)' }}>
            Demo accounts only (not for production employees). Open two tabs as Arjun &amp; Priya to test live double opt-in matching and PostgreSQL 17 RLS isolation.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleJudgeQuickSignIn('ARJUN')}
              className="fp-btn py-2 px-3 rounded-lg text-xs font-semibold border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              Sign In as Arjun
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleJudgeQuickSignIn('PRIYA')}
              className="fp-btn py-2 px-3 rounded-lg text-xs font-semibold border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
            >
              Sign In as Priya
            </button>
          </div>
        </details>

        {/* Mode Switcher */}
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-xl border text-xs"
          style={{ borderColor: 'var(--fp-border)', background: isDark ? 'rgba(5,8,20,0.6)' : '#f1f5f9' }}
        >
          {(
            [
              { id: 'SIGN_IN', label: 'Sign In' },
              { id: 'SIGN_UP', label: 'Sign Up' },
              { id: 'PROFILE', label: 'Profile' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
                setTab(item.id);
              }}
              className="fp-btn py-1.5 rounded-lg font-semibold"
              style={{
                background: tab === item.id ? 'var(--fp-accent-soft)' : 'transparent',
                color: tab === item.id ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Email & Password Sign In (Amplify Gen 3 Better Auth) */}
        {tab === 'SIGN_IN' && (
          <form onSubmit={(e) => void handleCognitoSignIn(e)} className="space-y-3.5">
            {!authReady && (
              <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-300">
                Amplify Gen 3 auth backend is injected on production deploy. Use <strong>1-Click Judge Mode</strong> or the <strong>Profile</strong> tab for local preview.
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor="fp-signin-email" className="text-xs font-semibold">
                Email Address
              </label>
              <input
                id="fp-signin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none font-mono"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="fp-signin-pw" className="text-xs font-semibold">
                Password
              </label>
              <input
                id="fp-signin-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}
            {notice && (
              <p className="text-xs text-emerald-400 inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4" /> {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !authReady}
              className="fp-btn fp-pill-cta w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {busy
                ? 'Signing in...'
                : gen3Ready
                  ? 'Sign In with Amplify Gen 3'
                  : 'Sign In'}
            </button>
          </form>
        )}

        {/* Amazon Cognito Sign Up */}
        {tab === 'SIGN_UP' && (
          <form onSubmit={(e) => void handleCognitoSignUp(e)} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="fp-signup-name" className="text-xs font-semibold">
                Full Name
              </label>
              <input
                id="fp-signup-name"
                type="text"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Abhishek Gupta"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="fp-signup-email" className="text-xs font-semibold">
                Email Address
              </label>
              <input
                id="fp-signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none font-mono"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="fp-signup-pw" className="text-xs font-semibold">
                Password (8+ chars, upper, lower, number, symbol)
              </label>
              <input
                id="fp-signup-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="StrongPass!2026"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}
            {notice && <p className="text-xs text-emerald-400">{notice}</p>}

            <button
              type="submit"
              disabled={busy || !authReady}
              className="fp-btn fp-pill-cta w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy
                ? 'Creating Account...'
                : gen3Ready
                  ? 'Create Amplify Gen 3 Account'
                  : 'Create Account'}
            </button>
          </form>
        )}

        {/* Amazon Cognito 6-Digit Email Verification */}
        {tab === 'CONFIRM' && (
          <form onSubmit={(e) => void handleCognitoConfirm(e)} className="space-y-3.5">
            <div className="p-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-xs text-cyan-300">
              We sent a 6-digit verification code to <strong className="font-mono">{email}</strong>.
            </div>

            <div className="space-y-1">
              <label htmlFor="fp-verify-code" className="text-xs font-semibold">
                6-Digit Verification Code
              </label>
              <input
                id="fp-verify-code"
                type="text"
                inputMode="numeric"
                required
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full px-3.5 py-2 rounded-xl text-sm border outline-none font-mono"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}
            {notice && <p className="text-xs text-emerald-400">{notice}</p>}

            <button
              type="submit"
              disabled={busy}
              className="fp-btn fp-pill-cta w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <KeyRound className="h-4 w-4" />
              {busy ? 'Verifying...' : 'Verify Email & Sign In'}
            </button>
          </form>
        )}

        {/* Quick Workspace Profile & Floor Settings */}
        {tab === 'PROFILE' && (
          <form onSubmit={handleProfileSave} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="fp-prof-name" className="text-xs font-semibold">
                Display Name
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
            {notice && (
              <div className="text-xs text-emerald-400 inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4" /> {notice}
              </div>
            )}

            <button
              type="submit"
              className="fp-btn fp-pill-cta w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="h-4 w-4" />
              Save Workspace Profile
            </button>
          </form>
        )}

        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--fp-border)' }}
        >
          {session.mode === 'AMPLIFY_AUTH' ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="fp-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border"
              style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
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
