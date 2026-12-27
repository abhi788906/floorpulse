import React, { useState } from 'react';
import { Check, LocateFixed, MapPinOff, Share2, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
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
  const [checkingGps, setCheckingGps] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleCopyInvite = () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://main.dofwsur3zv69d.amplifyapp.com';
    const inviteText = `Join our campus floor on FloorPulse (Privacy-First Office OS on AWS): ${shareUrl}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(inviteText);
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2400);
  };

  const handleRealGpsCheck = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsNotice('Browser Geolocation unavailable — using simulated campus perimeter.');
      return;
    }
    setCheckingGps(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const res = applyGpsCheck(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          true,
        );
        setCheckingGps(false);
        setGpsNotice(
          res.inside
            ? `GPS verified inside campus (${res.distanceMeters}m from center).`
            : `GPS is ${res.distanceMeters}m outside campus (>${DEFAULT_CAMPUS_PERIMETER.radiusMeters}m) — auto-disconnected & wiped coords.`,
        );
      },
      () => {
        setCheckingGps(false);
        setGpsNotice('Location permission declined — keeping opt-in privacy mode.');
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 30000 },
    );
  };

  return (
    <div
      className="border-t py-2.5 px-4 text-xs"
      style={{
        background: theme === 'dark' ? 'rgba(11, 16, 34, 0.85)' : 'rgba(241, 245, 249, 0.94)',
        borderColor: 'var(--fp-border)',
        color: 'var(--fp-text-muted)',
      }}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {geofence.monitoringActive ? (
            <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
          ) : (
            <MapPinOff className="h-4 w-4 text-amber-400 shrink-0" />
          )}

          {geofence.monitoringActive ? (
            <span>
              <strong style={{ color: 'var(--fp-text)' }}>Office Wi-Fi + GPS Geofence Locked</strong>{' '}
              &middot;{' '}
              <span className="font-semibold" style={{ color: 'var(--fp-cyan)' }}>
                {session.officeName} ({geofence.deskCoords?.x}, {geofence.deskCoords?.y})
              </span>{' '}
              &middot;{' '}
              <span className="font-mono tabular-nums">
                {lastDistanceMeters}m / {DEFAULT_CAMPUS_PERIMETER.radiusMeters}m
              </span>
            </span>
          ) : (
            <span>
              <strong className="text-amber-400">Off-Campus Privacy Shield Engaged</strong> &middot;{' '}
              Monitoring stopped &amp; floor coordinates wiped (<code className="font-mono">null</code>)
              {lastServerWipeReceipt && (
                <span className="ml-1.5 font-mono text-emerald-400">
                  &middot; {lastServerWipeReceipt}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border"
            style={{
              background: session.mode === 'AMPLIFY_AUTH' && isCloudLive
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(99, 102, 241, 0.1)',
              borderColor: session.mode === 'AMPLIFY_AUTH' && isCloudLive
                ? 'rgba(16, 185, 129, 0.4)'
                : 'var(--fp-border)',
              color: session.mode === 'AMPLIFY_AUTH' && isCloudLive ? '#34d399' : 'var(--fp-text-muted)',
            }}
          >
            {session.mode === 'AMPLIFY_AUTH' && isCloudLive
              ? 'Cognito · Live AWS Sync'
              : 'Guest Sandbox · Sign In for Cloud Sync'}
          </span>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          >
            {copiedInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Share2 className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            )}
            {copiedInvite ? 'Invite Copied!' : 'Invite Team'}
          </button>

          <button
            type="button"
            onClick={handleRealGpsCheck}
            disabled={checkingGps}
            className="fp-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border"
            style={{
              background: 'var(--fp-surface)',
              borderColor: 'var(--fp-border)',
              color: 'var(--fp-text)',
            }}
          >
            <LocateFixed className="h-3.5 w-3.5" style={{ color: 'var(--fp-cyan)' }} />
            {checkingGps ? 'Checking GPS...' : 'Verify Real GPS'}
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

      {gpsNotice && (
        <div
          className="max-w-7xl mx-auto mt-1.5 text-[11px] font-mono"
          style={{ color: 'var(--fp-cyan)' }}
        >
          {gpsNotice}
        </div>
      )}
    </div>
  );
};
