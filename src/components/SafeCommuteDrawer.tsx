import React, { useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  Home,
  Link2,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import {
  INITIAL_COMPANY_CAB,
  isSafeHttpsUrl,
  markTripReachedHome,
  type ActiveCommuteTrip,
} from '../engine/commuteAndBeacons';
import { useFloorPulse } from '../state/FloorPulseStore';

export const SafeCommuteDrawer: React.FC = () => {
  const { theme } = useFloorPulse();
  const [trip, setTrip] = useState<ActiveCommuteTrip>(INITIAL_COMPANY_CAB);
  const [extProvider, setExtProvider] = useState<'UBER' | 'OLA' | 'RAPIDO'>('UBER');
  const [extDriver, setExtDriver] = useState('');
  const [extPlate, setExtPlate] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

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
      verifiedMarshalPhone: '+91-80-4000-9911 (24x7 Security Desk)',
      checkedInAtIso: null,
    });
    setExtDriver('');
    setExtPlate('');
    setExtUrl('');
  };

  const isDark = theme === 'dark';

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Active Safe Commute Monitor (Company Cab or External Uber/Ola) */}
      <div className="lg:col-span-7 min-w-0 fp-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-emerald-500/15 border border-emerald-500/35">
              <Car className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg">Safe Commute Home Monitor</h2>
              <p className="text-xs" style={{ color: 'var(--fp-text-muted)' }}>
                Owner-scoped private trip telemetry &middot; Auto-wipes on Reached Home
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
            {trip.status === 'SOS_ACTIVE' && 'SOS Escalated to Security Desk'}
            {trip.status === 'BOARDING' && 'Company Cab Boarding'}
            {trip.status === 'EN_ROUTE' && `${trip.provider} Ride En Route`}
          </span>
        </div>

        {/* SOS Alert Banner */}
        {trip.status === 'SOS_ACTIVE' && (
          <div className="p-4 rounded-xl border border-red-500/45 bg-red-500/12 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-red-300">
              <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
              <div>
                <div className="font-bold text-red-200">Emergency SOS Active</div>
                <div>
                  24x7 Campus Security Desk alerted with vehicle{' '}
                  <strong className="font-mono">{trip.vehicleNumber}</strong> ({trip.driverName}).
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTrip((prev) => ({ ...prev, status: 'EN_ROUTE' }))}
              className="fp-btn px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-400/40 text-red-200"
            >
              Stand Down SOS
            </button>
          </div>
        )}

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

        {/* Marshal & Live Share Link Row */}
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
                onClick={() => setTrip((prev) => markTripReachedHome(prev))}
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
                Safe arrival confirmed &middot; Live tracking link wiped.
              </span>
              <button
                type="button"
                onClick={() => setTrip(INITIAL_COMPANY_CAB)}
                className="fp-btn px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                Reset Demo Trip
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Monitor External Ride (Uber / Ola / Rapido) */}
      <div className="lg:col-span-5 min-w-0 fp-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4" style={{ color: 'var(--fp-cyan)' }} />
          <h3 className="font-display font-bold text-base">Monitor Personal Uber / Ola Ride</h3>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--fp-text-muted)' }}>
          Booked your own cab or auto? Paste your HTTPS live trip-share URL so FloorPulse can keep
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
  );
};
