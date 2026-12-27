import { describe, expect, it } from 'vitest';
import {
  createCultureBeacon,
  INITIAL_BEACONS,
  INITIAL_CARPOOLS,
  INITIAL_COMPANY_CAB,
  isSafeHttpsUrl,
  markTripReachedHome,
  releaseCarpoolSeat,
  reserveCarpoolSeat,
  toggleBeaconRsvp,
} from '../../src/engine/commuteAndBeacons';

describe('Safe Commute URL Security & Check-In Invariants', () => {
  it('accepts valid HTTPS ride-tracking URLs and blocks XSS or insecure schemes', () => {
    expect(isSafeHttpsUrl('https://trip.uber.com/abc123')).toBe(true);
    expect(isSafeHttpsUrl('https://ola.cab/live/9876')).toBe(true);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpsUrl('http://insecure.example.com/trip')).toBe(false);
    expect(isSafeHttpsUrl('')).toBe(false);
  });

  it('wipes live share URL and marks REACHED_HOME upon safe arrival check-in', () => {
    const completed = markTripReachedHome(INITIAL_COMPANY_CAB);
    expect(completed.status).toBe('REACHED_HOME');
    expect(completed.etaMinutes).toBe(0);
    expect(completed.liveShareUrl).toBeNull();
    expect(completed.checkedInAtIso).not.toBeNull();
  });
});

describe('Office Carpool & Culture Beacon Invariants', () => {
  it('reserves and releases carpool seats without exceeding capacity or double-booking', () => {
    const rideId = INITIAL_CARPOOLS[0].id;
    const afterReserve = reserveCarpoolSeat(INITIAL_CARPOOLS, rideId, 'Abhishek Gupta');
    const ride = afterReserve.find((r) => r.id === rideId)!;
    expect(ride.riders).toContain('Abhishek Gupta');

    // Duplicate booking is ignored
    const afterDup = reserveCarpoolSeat(afterReserve, rideId, 'Abhishek Gupta');
    expect(afterDup.find((r) => r.id === rideId)!.riders.length).toBe(ride.riders.length);

    // Release restores seat
    const afterRelease = releaseCarpoolSeat(afterDup, rideId, 'Abhishek Gupta');
    expect(afterRelease.find((r) => r.id === rideId)!.riders).not.toContain('Abhishek Gupta');
  });

  it('creates new culture beacons and toggles attendee RSVP cleanly', () => {
    const created = createCultureBeacon(
      { kind: 'TREATS', title: 'Fresh Gulab Jamun', location: 'Pantry', startsIn: 'Now' },
      'Abhishek Gupta',
    );
    expect(created.attendees).toEqual(['Abhishek Gupta']);

    const toggled = toggleBeaconRsvp(INITIAL_BEACONS, INITIAL_BEACONS[0].id, 'Abhishek Gupta');
    expect(toggled[0].attendees).toContain('Abhishek Gupta');

    const untoggled = toggleBeaconRsvp(toggled, INITIAL_BEACONS[0].id, 'Abhishek Gupta');
    expect(untoggled[0].attendees).not.toContain('Abhishek Gupta');
  });
});
