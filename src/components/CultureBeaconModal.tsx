import React, { useState } from 'react';
import { Calendar, Check, Coffee, Cookie, MapPin, Plus, Sparkles, Users, X } from 'lucide-react';
import {
  createCultureBeacon,
  toggleBeaconRsvp,
  type BeaconKind,
} from '../engine/commuteAndBeacons';
import { useFloorPulse } from '../state/FloorPulseStore';
import { createCloudBeacon } from '../services/cloudApi';

const KIND_STYLE: Record<BeaconKind, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  COFFEE: {
    label: 'Coffee / Chai',
    color: '#818cf8',
    bg: 'rgba(99, 102, 241, 0.16)',
    icon: <Coffee className="h-3.5 w-3.5" />,
  },
  TREATS: {
    label: 'Pantry Sweets',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    icon: <Cookie className="h-3.5 w-3.5" />,
  },
  EVENT: {
    label: 'Office Event',
    color: '#22d3ee',
    bg: 'rgba(34, 211, 238, 0.15)',
    icon: <Calendar className="h-3.5 w-3.5" />,
  },
};

export const CultureBeaconStrip: React.FC = () => {
  const { theme, session, userFloor, beacons, setBeacons, isCloudLive } = useFloorPulse();
  const [modalOpen, setModalOpen] = useState(false);

  const [kind, setKind] = useState<BeaconKind>('COFFEE');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('Coffee Gupshup Lounge');
  const [startsIn, setStartsIn] = useState('In 10 mins');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const next = createCultureBeacon({ kind, title, location, startsIn }, session.userName);
    setBeacons((prev) => [next, ...prev]);
    void createCloudBeacon({
      category: kind,
      title: title.trim(),
      hostName: session.userName,
      locationLabel: location.trim() || 'Pantry Hub',
      floor: userFloor,
    });
    setTitle('');
    setModalOpen(false);
  };

  const isDark = theme === 'dark';

  return (
    <section aria-label="Live office culture beacons" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <h2 className="font-display font-bold text-lg tracking-tight">
            Live Campus Culture Beacons
          </h2>
          <span
            className="text-xs font-mono px-2.5 py-0.5 rounded-full border"
            style={{ borderColor: 'var(--fp-border)', color: 'var(--fp-text-muted)' }}
          >
            {beacons.length} active{isCloudLive ? ' · AWS Sync' : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="fp-btn fp-pill-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          Ping Coffee, Sweets or Event
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {beacons.map((b) => {
          const meta = KIND_STYLE[b.kind];
          const joined = b.attendees.includes(session.userName);
          return (
            <article key={b.id} className="fp-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    {meta.icon}
                    {meta.label}
                  </span>
                  <span className="text-[11px] font-mono" style={{ color: 'var(--fp-text-muted)' }}>
                    {b.startsIn}
                  </span>
                </div>

                <h3 className="font-display font-bold text-sm leading-snug">{b.title}</h3>
                <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{b.location}</span>
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--fp-border)' }}>
                <span className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--fp-text-muted)' }}>
                  <Users className="h-3.5 w-3.5" />
                  <span className="tabular-nums font-semibold" style={{ color: 'var(--fp-text)' }}>
                    {b.attendees.length}
                  </span>{' '}
                  going &middot; by {b.hostName.split(' ')[0]}
                </span>

                <button
                  type="button"
                  onClick={() => setBeacons((prev) => toggleBeaconRsvp(prev, b.id, session.userName))}
                  className="fp-btn px-3 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1"
                  style={{
                    background: joined ? 'var(--fp-accent-soft)' : 'transparent',
                    borderColor: joined ? 'var(--fp-cyan)' : 'var(--fp-border)',
                    color: joined ? 'var(--fp-cyan)' : 'var(--fp-text)',
                  }}
                >
                  {joined ? (
                    <>
                      <Check className="h-3 w-3" /> Joined
                    </>
                  ) : (
                    'Join (+1)'
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Beacon Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ background: 'rgba(5, 8, 20, 0.72)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Create culture beacon"
        >
          <div className="fp-card w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Drop a Floor 4 Culture Beacon</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="fp-btn h-8 w-8 rounded-full border flex items-center justify-center"
                style={{ borderColor: 'var(--fp-border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(['COFFEE', 'TREATS', 'EVENT'] as BeaconKind[]).map((k) => {
                  const active = kind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setKind(k);
                        setLocation(
                          k === 'COFFEE'
                            ? 'Coffee Gupshup Lounge'
                            : k === 'TREATS'
                              ? 'Pantry & Treats · Floor 4'
                              : 'Glass War Room',
                        );
                      }}
                      className="fp-btn py-2 px-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5"
                      style={{
                        background: active ? KIND_STYLE[k].bg : 'transparent',
                        borderColor: active ? KIND_STYLE[k].color : 'var(--fp-border)',
                        color: active ? KIND_STYLE[k].color : 'var(--fp-text-muted)',
                      }}
                    >
                      {KIND_STYLE[k].icon}
                      {KIND_STYLE[k].label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="beacon-title" className="text-xs font-semibold">
                  What&apos;s happening?
                </label>
                <input
                  id="beacon-title"
                  type="text"
                  required
                  maxLength={90}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Fresh Gulab Jamun in Pantry or 10-min Chai break!"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                  style={{
                    background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                    borderColor: 'var(--fp-border)',
                    color: 'var(--fp-text)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="beacon-loc" className="text-xs font-semibold">
                    Floor Zone
                  </label>
                  <input
                    id="beacon-loc"
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    style={{
                      background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                      borderColor: 'var(--fp-border)',
                      color: 'var(--fp-text)',
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="beacon-time" className="text-xs font-semibold">
                    When
                  </label>
                  <input
                    id="beacon-time"
                    type="text"
                    required
                    value={startsIn}
                    onChange={(e) => setStartsIn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    style={{
                      background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                      borderColor: 'var(--fp-border)',
                      color: 'var(--fp-text)',
                    }}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="fp-btn px-4 py-2 rounded-xl text-xs font-semibold border"
                  style={{ borderColor: 'var(--fp-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="fp-btn fp-pill-cta px-5 py-2 rounded-xl text-xs font-semibold"
                >
                  Broadcast to Floor 4
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
