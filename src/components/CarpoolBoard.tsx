import React, { useState } from 'react';
import { Car, Check, Clock, MapPin, Plus, Users } from 'lucide-react';
import {
  INITIAL_CARPOOLS,
  releaseCarpoolSeat,
  reserveCarpoolSeat,
  type CarpoolRide,
} from '../engine/commuteAndBeacons';
import { useFloorPulse } from '../state/FloorPulseStore';

export const CarpoolBoard: React.FC = () => {
  const { theme, session } = useFloorPulse();
  const [rides, setRides] = useState<CarpoolRide[]>(INITIAL_CARPOOLS);
  const [showForm, setShowForm] = useState(false);

  const [corridor, setCorridor] = useState('');
  const [departureTime, setDepartureTime] = useState('6:45 PM');
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [totalSeats, setTotalSeats] = useState(3);

  const handleOfferRide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!corridor.trim()) return;
    const nextRide: CarpoolRide = {
      id: `car-${Date.now()}`,
      driverName: session.userName,
      driverTeam: 'DevSecOps',
      corridor: corridor.trim(),
      departureTime: departureTime.trim() || '6:30 PM',
      vehicleLabel: vehicleLabel.trim() || 'Verified Employee Vehicle',
      totalSeats: Math.max(1, Math.min(4, totalSeats)),
      riders: [],
    };
    setRides((prev) => [nextRide, ...prev]);
    setCorridor('');
    setVehicleLabel('');
    setShowForm(false);
  };

  const isDark = theme === 'dark';

  return (
    <section aria-label="Office carpool hub" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Car className="h-4 w-4 text-emerald-400" />
          <h2 className="font-display font-bold text-lg tracking-tight">
            Verified Office Carpool Corridors
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="fp-btn px-4 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5"
          style={{
            borderColor: 'var(--fp-border)',
            background: 'var(--fp-surface)',
            color: 'var(--fp-text)',
          }}
        >
          <Plus className="h-3.5 w-3.5 text-emerald-400" />
          {showForm ? 'Close Form' : 'Offer a Carpool Seat'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleOfferRide} className="fp-card p-5 grid sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="car-corridor" className="text-xs font-semibold">
              Route Corridor
            </label>
            <input
              id="car-corridor"
              type="text"
              required
              value={corridor}
              onChange={(e) => setCorridor(e.target.value)}
              placeholder="e.g., Bellandur -> Sarjapur Rd"
              className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="car-time" className="text-xs font-semibold">
              Departure
            </label>
            <input
              id="car-time"
              type="text"
              required
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="car-seats" className="text-xs font-semibold">
              Open Seats
            </label>
            <select
              id="car-seats"
              value={totalSeats}
              onChange={(e) => setTotalSeats(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            >
              <option value={1}>1 seat</option>
              <option value={2}>2 seats</option>
              <option value={3}>3 seats</option>
              <option value={4}>4 seats</option>
            </select>
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="car-vehicle" className="text-xs font-semibold">
              Vehicle &amp; Plate (Optional)
            </label>
            <input
              id="car-vehicle"
              type="text"
              value={vehicleLabel}
              onChange={(e) => setVehicleLabel(e.target.value)}
              placeholder="e.g., Maruti Brezza · KA-01-XY-5511"
              className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
              style={{
                background: isDark ? 'rgba(5, 8, 20, 0.75)' : '#f8fafc',
                borderColor: 'var(--fp-border)',
                color: 'var(--fp-text)',
              }}
            />
          </div>

          <button
            type="submit"
            className="fp-btn fp-pill-cta py-2 px-4 rounded-xl text-xs font-semibold"
          >
            Publish Ride
          </button>
        </form>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        {rides.map((ride) => {
          const seatsLeft = Math.max(0, ride.totalSeats - ride.riders.length);
          const reserved = ride.riders.includes(session.userName);
          return (
            <article key={ride.id} className="fp-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm">{ride.driverName}</span>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full"
                    style={{
                      background: seatsLeft > 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.14)',
                      color: seatsLeft > 0 ? '#34d399' : 'var(--fp-text-muted)',
                    }}
                  >
                    <Users className="h-3 w-3" />
                    {seatsLeft}/{ride.totalSeats} seats left
                  </span>
                </div>

                <p className="text-xs flex items-start gap-1.5" style={{ color: 'var(--fp-text-muted)' }}>
                  <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-cyan-400" />
                  <span>{ride.corridor}</span>
                </p>

                <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--fp-text-muted)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {ride.departureTime}
                  </span>
                  <span className="font-mono truncate max-w-[160px]">{ride.vehicleLabel}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={!reserved && seatsLeft === 0}
                onClick={() =>
                  setRides((prev) =>
                    reserved
                      ? releaseCarpoolSeat(prev, ride.id, session.userName)
                      : reserveCarpoolSeat(prev, ride.id, session.userName),
                  )
                }
                className="fp-btn w-full py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                style={{
                  background: reserved ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                  borderColor: reserved ? '#10b981' : 'var(--fp-border)',
                  color: reserved ? '#34d399' : 'var(--fp-text)',
                }}
              >
                {reserved ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Seat Reserved (Release)
                  </>
                ) : seatsLeft === 0 ? (
                  'Car Full'
                ) : (
                  'Reserve Carpool Seat'
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
};
