import React, { useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  History,
  Home,
  KeyRound,
  Link2,
  PhoneCall,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  advanceCommuteMilestone,
  COMMUTE_MILESTONES,
  createCommuteHistoryEntry,
  INITIAL_COMPANY_CAB,
  isSafeHttpsUrl,
  markTripReachedHome,
  verifyBoardingOtp,
} from '../engine/commuteAndBeacons';
import { useFloorPulse } from '../state/FloorPulseStore';

export const SafeCommuteDrawer: React.FC = () => {
  const {
    theme,
    activeTrip: trip,
    setActiveTrip: setTrip,
    emergencyContact,
    setEmergencyContact,
    tripHistory,
    addTripHistoryEntry,
  } = useFloorPulse();

  const [extProvider, setExtProvider] = useState<'UBER' | 'OLA' | 'RAPIDO'>('UBER');
  const [extDriver, setExtDriver] = useState('');
  const [extPlate, setExtPlate] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  const [editingContact, setEditingContact] = useState(false);
  const [contactName, setContactName] = useState(emergencyContact.name);
  const [contactRel, setContactRel] = useState(emergencyContact.relation);
  const [contactPhone, setContactPhone] = useState(emergencyContact.phone);

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyBoardingOtp(otpInput, trip.boardingOtp)) {
      setOtpError(`Invalid OTP. Match driver code ${trip.boardingOtp} before boarding.`);
      return;
    }
    setOtpError(null);
    setOtpInput('');
    setTrip((prev) => ({
      ...prev,
      otpVerified: true,
      status: 'EN_ROUTE',
      milestoneIndex: Math.max(1, prev.milestoneIndex),
    }));
  };

  const handleReachedHome = () => {
    const completed = markTripReachedHome(trip);
    setTrip(completed);
    addTripHistoryEntry(createCommuteHistoryEntry(completed, emergencyContact));
  };

  const handleAdvanceCheckpoint = () => {
    const next = advanceCommuteMilestone(trip);
    setTrip(next);
    if (next.status === 'REACHED_HOME' && trip.status !== 'REACHED_HOME') {
      addTripHistoryEntry(createCommuteHistoryEntry(next, emergencyContact));
    }
  };

  const handleAttachExternalRide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSafeHttpsUrl(extUrl)) {
      setUrlError('Please paste a valid HTTPS live ride-share link (e.g., https://trip.uber.com/...).');
      return;
    }
    setUrlError(null);
    setTrip({
      provider: extProvider,
      driverName: extDriver.trim() || `${extProvider} Verified Driver`,
      vehicleNumber: extPlate.trim().toUpperCase() || 'KA-01-AB-0000',
      pickupBay: 'Main Gate Pickup Zone',
      etaMinutes: 22,
      liveShareUrl: extUrl.trim(),
      status: 'EN_ROUTE',
      verifiedMarshalPhone: '112 (Emergency Services — Direct Dial)',
      checkedInAtIso: null,
      boardingOtp: '0000',
      otpVerified: true,
      milestoneIndex: 1,
    });
    setExtDriver('');
    setExtPlate('');
    setExtUrl('');
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    setEmergencyContact({
      name: contactName.trim(),
      relation: contactRel.trim() || 'Family',
      phone: contactPhone.trim(),
    });
    setEditingContact(false);
  };

  const isDark = theme === 'dark';
  const progressPct = Math.round(((trip.milestoneIndex + 1) / COMMUTE_MILESTONES.length) * 100);

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Active Safe Commute Monitor + OTP + Route Milestone Stepper */}
      <div className="lg:col-span-7 min-w-0 space-y-5">
        <div className="fp-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-emerald-500/15 border border-emerald-500/35">
                <Car className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg">Safe Commute Home Monitor</h2>
                <p className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                  Owner-scoped private trip &middot; Auto-notifies {emergencyContact.name} on arrival
                </p>
              </div>
            </div>

            <span
              className="px-3 py-1 rounded-full text-xs font-semibold"
              style={{
                background:
                  trip.status === 'REACHED_HOME'
                    ? 'rgba(16, 185, 129, 0.16)'
                    : trip.status === 'SOS_ACTIVE'
                      ? 'rgba(239, 68, 68, 0.2)'
                      : 'rgba(34, 211, 238, 0.14)',
                color:
                  trip.status === 'REACHED_HOME'
                    ? '#34d399'
                    : trip.status === 'SOS_ACTIVE'
                      ? '#f87171'
                      : 'var(--fp-cyan)',
              }}
            >
              {trip.status === 'REACHED_HOME' && 'Reached Home Safely'}
              {trip.status === 'SOS_ACTIVE' && 'Emergency Quick-Dial Open'}
              {trip.status === 'BOARDING' && 'Awaiting 4-Digit Cab OTP'}
              {trip.status === 'EN_ROUTE' && `${trip.provider.replace('_', ' ')} En Route`}
            </span>
          </div>

          {/* Honest Emergency Quick-Dial Panel (Real tel:112 & sms: links — never fakes an automated alert) */}
          {trip.status === 'SOS_ACTIVE' && (
            <div className="p-4 rounded-xl border border-red-500/45 bg-red-500/12 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-red-200">
                  <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold text-red-100">Emergency Quick-Dial (Direct Device Call/SMS)</div>
                    <div className="text-red-200/90">
                      FloorPulse does <strong>not</strong> auto-dispatch calls or SMS. Tap below to
                      call emergency services or message <strong>{emergencyContact.name}</strong>{' '}
                      directly from your device with vehicle{' '}
                      <strong className="font-mono">{trip.vehicleNumber}</strong>.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTrip((prev) => ({ ...prev, status: 'EN_ROUTE' }))}
                  className="fp-btn px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-400/40 text-red-200 shrink-0"
                >
                  Close Panel
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="tel:112"
                  className="fp-btn px-3.5 py-2 rounded-lg text-xs font-bold bg-red-600 text-white inline-flex items-center gap-1.5"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call 112 (Emergency)
                </a>
                {emergencyContact.phone && (
                  <>
                    <a
                      href={`tel:${emergencyContact.phone.replace(/[^\d+]/g, '')}`}
                      className="fp-btn px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-400/50 text-red-100 inline-flex items-center gap-1.5"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      Call {emergencyContact.name}
                    </a>
                    <a
                      href={`sms:${emergencyContact.phone.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(
                        `Need help — currently in vehicle ${trip.vehicleNumber} (${trip.provider}). Please call me.`,
                      )}`}
                      className="fp-btn px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-400/50 text-red-100 inline-flex items-center gap-1.5"
                    >
                      SMS {emergencyContact.name}
                    </a>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 4-Digit Cab Boarding OTP Verification */}
          {!trip.otpVerified && trip.status === 'BOARDING' && (
            <form
              onSubmit={handleVerifyOtp}
              className="p-4 rounded-2xl border space-y-2.5"
              style={{
                background: 'rgba(34, 211, 238, 0.08)',
                borderColor: 'rgba(34, 211, 238, 0.32)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--fp-cyan)' }}>
                  <KeyRound className="h-4 w-4" />
                  Verify 4-Digit Cab Boarding OTP
                </span>
                <span className="font-mono text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                  Driver Code: <strong style={{ color: 'var(--fp-text)' }}>{trip.boardingOtp}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 4-digit OTP (e.g. 4821)"
                  aria-label="4-digit cab boarding OTP"
                  className="flex-1 px-3 py-2 rounded-xl text-xs font-mono border outline-none"
                  style={{
                    background: isDark ? 'rgba(5, 8, 20, 0.85)' : '#ffffff',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                />
                <button
                  type="submit"
                  className="fp-btn fp-pill-cta px-4 py-2 rounded-xl text-xs font-semibold shrink-0"
                >
                  Verify &amp; Board
                </button>
              </div>
              {otpError && <p className="text-xs text-red-400">{otpError}</p>}
            </form>
          )}

          {/* Live Route Milestone Stepper */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{
              background: isDark ? 'rgba(5, 8, 20, 0.65)' : '#f8fafc',
              borderColor: 'var(--fp-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold uppercase text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                Live Route Progress ({progressPct}%)
              </span>
              {trip.status !== 'REACHED_HOME' && (
                <button
                  type="button"
                  onClick={handleAdvanceCheckpoint}
                  className="fp-btn inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg border"
                  style={{ borderColor: 'rgba(34, 211, 238, 0.35)', color: 'var(--fp-cyan)' }}
                >
                  Advance Checkpoint <ChevronRight className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="h-2 rounded-full overflow-hidden bg-slate-800/70">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #06b6d4, #10b981)',
                  transition: 'width 240ms var(--fp-ease)',
                }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {COMMUTE_MILESTONES.map((label, idx) => {
                const reached = idx <= trip.milestoneIndex;
                return (
                  <div
                    key={label}
                    className="flex items-start gap-1.5"
                    style={{ color: reached ? 'var(--fp-text)' : 'var(--fp-text-muted)' }}
                  >
                    <span
                      className="h-2 w-2 rounded-full mt-1 shrink-0"
                      style={{ background: reached ? '#10b981' : '#475569' }}
                    />
                    <span className="leading-tight">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Driver & Vehicle Verification Card */}
          <div
            className="p-4 rounded-2xl border grid sm:grid-cols-2 gap-4"
            style={{
              background: isDark ? 'rgba(5, 8, 20, 0.65)' : '#f8fafc',
              borderColor: 'var(--fp-border)',
            }}
          >
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase" style={{ color: 'var(--fp-text-muted)' }}>
                Assigned Driver ({trip.provider.replace('_', ' ')})
              </div>
              <div className="font-display font-bold text-base">{trip.driverName}</div>
              <div className="text-xs font-mono" style={{ color: 'var(--fp-cyan)' }}>
                Plate: {trip.vehicleNumber}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase" style={{ color: 'var(--fp-text-muted)' }}>
                Pickup &amp; ETA
              </div>
              <div className="text-sm font-semibold">{trip.pickupBay}</div>
              <div className="text-xs inline-flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
                <Clock className="h-3.5 w-3.5 text-emerald-400" />
                {trip.status === 'REACHED_HOME'
                  ? 'Trip completed & cleared'
                  : `Live ETA: ${trip.etaMinutes} mins`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
              <PhoneCall className="h-3.5 w-3.5 text-cyan-400" />
              {trip.verifiedMarshalPhone}
            </span>

            {trip.liveShareUrl && isSafeHttpsUrl(trip.liveShareUrl) && (
              <a
                href={trip.liveShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold"
                style={{ color: 'var(--fp-cyan)' }}
              >
                Open Live Ride Tracker <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Primary Safety Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t" style={{ borderColor: 'var(--fp-border)' }}>
            {trip.status !== 'REACHED_HOME' ? (
              <>
                <button
                  type="button"
                  onClick={handleReachedHome}
                  className="fp-btn fp-pill-cta px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2"
                >
                  <Home className="h-4 w-4" />
                  I&apos;ve Reached Home Safely
                </button>

                <button
                  type="button"
                  onClick={() => setTrip((prev) => ({ ...prev, status: 'SOS_ACTIVE' }))}
                  className="fp-btn px-4 py-2.5 rounded-xl text-xs font-semibold border border-red-500/45 bg-red-500/12 text-red-400 inline-flex items-center gap-2"
                >
                  <AlertTriangle className="h-4 w-4" />
                  1-Click Safety SOS
                </button>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between w-full gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Arrival logged &amp; {emergencyContact.name} notified &middot; Live link wiped.
                </span>
                <button
                  type="button"
                  onClick={() => setTrip(INITIAL_COMPANY_CAB)}
                  className="fp-btn px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  Start Next Trip
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Persistent Safe-Arrival Commute History Log */}
        {tripHistory.length > 0 && (
          <div className="fp-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-sm">
                <History className="h-4 w-4 text-emerald-400" />
                Safe-Arrival Commute Log ({tripHistory.length})
              </div>
              <span className="text-[11px] font-mono text-emerald-400">Owner-Scoped</span>
            </div>
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {tripHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  <div>
                    <strong className="font-mono">{entry.vehicleNumber}</strong> &middot;{' '}
                    {entry.driverName}
                    <div className="text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
                      Notified: {entry.notifiedContact}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {new Date(entry.completedAtIso).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Trusted Emergency Contact Vault + External Uber/Ola Ride Monitor */}
      <div className="lg:col-span-5 min-w-0 space-y-5">
        <div className="fp-card p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display font-bold text-base">Trusted Emergency Contact</h3>
            </div>
            <button
              type="button"
              onClick={() => setEditingContact((e) => !e)}
              className="text-xs font-semibold"
              style={{ color: 'var(--fp-cyan)' }}
            >
              {editingContact ? 'Cancel' : 'Edit'}
            </button>
          </div>

          {editingContact ? (
            <form onSubmit={handleSaveContact} className="space-y-2.5">
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Contact name"
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={contactRel}
                  onChange={(e) => setContactRel(e.target.value)}
                  placeholder="Relation (Family)"
                  className="px-3 py-2 rounded-xl text-xs border outline-none"
                  style={{
                    background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                />
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91-98765-43210"
                  className="px-3 py-2 rounded-xl text-xs font-mono border outline-none"
                  style={{
                    background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                />
              </div>
              <button
                type="submit"
                className="fp-btn fp-pill-cta w-full py-2 rounded-xl text-xs font-semibold"
              >
                Save Emergency Contact
              </button>
            </form>
          ) : (
            <div
              className="p-3.5 rounded-xl border text-xs space-y-1"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.6)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
              }}
            >
              <div className="font-bold text-sm">
                {emergencyContact.name}{' '}
                <span className="text-xs font-normal" style={{ color: 'var(--fp-text-muted)' }}>
                  ({emergencyContact.relation})
                </span>
              </div>
              <div className="font-mono" style={{ color: 'var(--fp-cyan)' }}>
                {emergencyContact.phone}
              </div>
            </div>
          )}
        </div>

        {/* Personal Uber / Ola / Rapido Ride Monitor */}
        <div className="fp-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
            <h3 className="font-display font-bold text-base">Monitor Personal Uber / Ola Ride</h3>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
            Booked your own cab or auto? Paste your HTTPS live trip-share URL so FloorPulse keeps
            your safe-arrival check-in &amp; 1-click SOS ready until you reach home.
          </p>

          <form onSubmit={handleAttachExternalRide} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {(['UBER', 'OLA', 'RAPIDO'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setExtProvider(p)}
                  className="fp-btn py-1.5 rounded-xl text-xs font-semibold border"
                  style={{
                    background: extProvider === p ? 'var(--fp-accent-soft)' : 'transparent',
                    borderColor: extProvider === p ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    color: extProvider === p ? 'var(--fp-cyan)' : 'var(--fp-text-muted)',
                  }}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={extDriver}
                onChange={(e) => setExtDriver(e.target.value)}
                placeholder="Driver name"
                aria-label="External ride driver name"
                className="px-3 py-2 rounded-xl text-xs border outline-none"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
              <input
                type="text"
                value={extPlate}
                onChange={(e) => setExtPlate(e.target.value)}
                placeholder="KA-01-XX-1234"
                aria-label="External ride vehicle number"
                className="px-3 py-2 rounded-xl text-xs border outline-none font-mono"
                style={{
                  background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                  borderColor: 'var(--fp-border)',
                  color: 'var(--fp-text)',
                }}
              />
            </div>

            <input
              type="url"
              required
              value={extUrl}
              onChange={(e) => setExtUrl(e.target.value)}
              placeholder="https://trip.uber.com/your-live-share-link"
              aria-label="HTTPS live trip share link"
              className="w-full px-3 py-2.5 rounded-xl text-xs border outline-none font-mono"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />

            {urlError && <p className="text-xs text-red-400">{urlError}</p>}

            <button
              type="submit"
              className="fp-btn w-full py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-2"
              style={{
                background: isDark ? '#ffffff' : '#090d16',
                color: isDark ? '#050814' : '#ffffff',
                borderColor: 'transparent',
              }}
            >
              <ShieldCheck className="h-4 w-4" />
              Attach Live Ride to Safe Commute
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
