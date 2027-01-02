import React, { useState } from 'react';
import { Check, Copy, LocateFixed, Mail, MapPinOff, Share2, ShieldCheck, Wifi, WifiOff, X } from 'lucide-react';
import { DEFAULT_CAMPUS_PERIMETER } from '../engine/geofence';
import { useFloorPulse } from '../state/FloorPulseStore';

export const PrivacyGeofenceBar: React.FC = () => {
  const {
    theme,
    session,
    geofence,
    lastDistanceMeters,
    leaveOfficeGeofence,
    enterOfficeGeofence,
    applyGpsCheck,
    isCloudLive,
    lastServerWipeReceipt,
  } = useFloorPulse();

  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<boolean>(false);
  const [checkingGps, setCheckingGps] = useState(false);
  const [invitePanelOpen, setInvitePanelOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [ttlMinutes, setTtlMinutes] = useState<60 | 120 | 240>(120);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://floorpulse.amplify.app';
  const inviteText = `Join our campus floor on FloorPulse (Privacy-First Office OS on AWS): ${shareUrl}`;

  const handleCopyInvite = async () => {
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(inviteText);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = inviteText;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore fallback copy errors
      }
      document.body.removeChild(ta);
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2600);
  };

  const handleRealGpsCheck = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError(true);
      setGpsNotice('Browser Geolocation unavailable — client-side geofence fell back to manual opt-in mode.');
      return;
    }
    setCheckingGps(true);
    setGpsNotice(null);
    setGpsError(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const res = applyGpsCheck(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          geofence.officeWifiConnected,
        );
        setCheckingGps(false);
        setGpsError(false);
        setGpsNotice(
          res.inside
            ? `Client GPS check inside campus (${res.distanceMeters}m from center) · Server RLS TTL ${ttlMinutes}m.`
            : `Client GPS is ${res.distanceMeters}m outside campus (>${DEFAULT_CAMPUS_PERIMETER.radiusMeters}m) — auto-disconnected & wiped coords.`,
        );
      },
      () => {
        setCheckingGps(false);
        setGpsError(true);
        setGpsNotice(
          `Browser GPS unavailable or declined — use the manual Leave Office / Reconnect button; PostgreSQL 17 RLS still enforces your ${ttlMinutes}m presence TTL.`,
        );
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 30000 },
    );
  };

  return (
    <div
      className="border-t py-1.5 sm:py-2 px-3 sm:px-6 text-xs"
      style={{
        background: theme === 'dark' ? 'rgba(8, 12, 26, 0.88)' : 'rgba(248, 250, 252, 0.96)',
        borderColor: 'var(--fp-border)',
        color: 'var(--fp-text-muted)',
      }}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          {geofence.monitoringActive ? (
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          ) : (
            <MapPinOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          )}

          {geofence.monitoringActive ? (
            <span className="truncate">
              <strong className="hidden sm:inline" style={{ color: 'var(--fp-text)' }}>
                Client Geofence + RLS TTL
              </strong>
              <span className="hidden sm:inline"> &middot; </span>
              <span style={{ color: 'var(--fp-cyan)' }}>
                {session.officeName} ({geofence.deskCoords?.x}, {geofence.deskCoords?.y})
              </span>{' '}
              &middot;{' '}
              <span className="font-mono tabular-nums">
                {lastDistanceMeters}m/{DEFAULT_CAMPUS_PERIMETER.radiusMeters}m
              </span>
              <span className="hidden lg:inline ml-2 font-mono text-[11px] opacity-75">
                &middot;{' '}
                {session.mode === 'AMPLIFY_AUTH' && isCloudLive
                  ? 'Live Amplify Gen 3'
                  : 'Guest Sandbox'}
              </span>
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <strong className="text-amber-400">Off-Campus Wiped</strong> &middot;{' '}
              <code className="font-mono">deskCoords = null</code>
              {lastServerWipeReceipt && (
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(lastServerWipeReceipt);
                    }
                    setCopiedReceipt(true);
                    window.setTimeout(() => setCopiedReceipt(false), 2000);
                  }}
                  className="font-mono text-emerald-400 underline decoration-dotted hover:opacity-80"
                  title="Copy cryptographic wipe receipt"
                >
                  &middot; {copiedReceipt ? 'Receipt Copied' : lastServerWipeReceipt}
                </button>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {geofence.monitoringActive && (
            <label className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px]" style={{ color: 'var(--fp-text-muted)' }}>
              <span>TTL:</span>
              <select
                aria-label="Presence auto-expiry TTL"
                value={ttlMinutes}
                onChange={(e) => setTtlMinutes(Number(e.target.value) as 60 | 120 | 240)}
                className="rounded border px-1 py-0.5 text-[11px]"
                style={{ background: 'var(--fp-surface)', borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
              >
                <option value={60}>60m</option>
                <option value={120}>120m</option>
                <option value={240}>240m</option>
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              setInvitePanelOpen((o) => !o);
              void handleCopyInvite();
            }}
            aria-expanded={invitePanelOpen}
            className="fp-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap"
            style={{ color: invitePanelOpen ? 'var(--fp-cyan)' : 'var(--fp-text-muted)' }}
          >
            {copiedInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Share2 className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            )}
            <span>{copiedInvite ? 'Link Copied' : 'Invite'}</span>
          </button>

          <button
            type="button"
            onClick={handleRealGpsCheck}
            disabled={checkingGps}
            className="fp-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap"
            style={{ color: 'var(--fp-text-muted)' }}
          >
            <LocateFixed className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            <span>{checkingGps ? 'Checking...' : 'GPS'}</span>
          </button>

          <button
            type="button"
            onClick={geofence.monitoringActive ? leaveOfficeGeofence : enterOfficeGeofence}
            className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
            style={{
              background: geofence.monitoringActive
                ? 'rgba(245, 158, 11, 0.12)'
                : 'rgba(6, 182, 212, 0.14)',
              borderColor: geofence.monitoringActive
                ? 'rgba(245, 158, 11, 0.35)'
                : 'rgba(6, 182, 212, 0.4)',
              color: geofence.monitoringActive ? '#fbbf24' : 'var(--fp-cyan)',
            }}
          >
            {geofence.monitoringActive ? (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                Leave Office (Auto-Wipe)
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5" />
                Reconnect Office Wi-Fi
              </>
            )}
          </button>
        </div>
      </div>

      {invitePanelOpen && (
        <div
          role="region"
          aria-label="Invite teammates to FloorPulse"
          className="max-w-7xl mx-auto mt-2 p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2.5"
          style={{
            background: theme === 'dark' ? 'rgba(14, 24, 46, 0.92)' : '#f0f9ff',
            borderColor: 'rgba(34, 211, 238, 0.4)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <span className="font-mono text-[11px] font-bold text-cyan-400 shrink-0">
              Invite Teammates:
            </span>
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="FloorPulse live invite link"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-[200px] max-w-sm px-2.5 py-1 rounded-lg border text-[11px] font-mono outline-none"
              style={{
                background: theme === 'dark' ? 'rgba(5, 8, 20, 0.8)' : '#ffffff',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="fp-btn fp-pill-cta px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
            >
              {copiedInvite ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedInvite ? 'Copied!' : 'Copy Link'}
            </button>
            <a
              href={`mailto:?subject=${encodeURIComponent('Join me on FloorPulse')}&body=${encodeURIComponent(inviteText)}`}
              className="fp-btn px-3 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
              style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text)' }}
            >
              <Mail className="h-3 w-3 text-cyan-400" />
              Email Invite
            </a>
            <button
              type="button"
              onClick={() => setInvitePanelOpen(false)}
              aria-label="Close invite bar"
              className="p-1 rounded-md hover:opacity-80"
              style={{ color: 'var(--fp-text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {gpsNotice && (
        <div
          role="status"
          aria-live="polite"
          className="max-w-7xl mx-auto mt-1.5 text-[11px] font-mono flex items-center justify-between gap-2"
          style={{ color: gpsError ? '#fbbf24' : 'var(--fp-cyan)' }}
        >
          <span>{gpsNotice}</span>
          {gpsError && (
            <button
              type="button"
              onClick={handleRealGpsCheck}
              className="underline font-semibold shrink-0"
            >
              Retry GPS
            </button>
          )}
        </div>
      )}
    </div>
  );
};
