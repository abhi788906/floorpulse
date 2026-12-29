export type BeaconKind = 'COFFEE' | 'TREATS' | 'EVENT';

export interface CultureBeaconItem {
  id: string;
  kind: BeaconKind;
  title: string;
  location: string;
  hostName: string;
  startsIn: string;
  attendees: string[];
}

export interface CarpoolRide {
  id: string;
  driverName: string;
  driverTeam: string;
  corridor: string;
  departureTime: string;
  vehicleLabel: string;
  totalSeats: number;
  riders: string[];
}

export type CommuteStatus = 'BOARDING' | 'EN_ROUTE' | 'REACHED_HOME' | 'SOS_ACTIVE';

export interface ActiveCommuteTrip {
  provider: 'COMPANY_CAB' | 'UBER' | 'OLA' | 'RAPIDO';
  driverName: string;
  vehicleNumber: string;
  pickupBay: string;
  etaMinutes: number;
  liveShareUrl: string | null;
  status: CommuteStatus;
  verifiedMarshalPhone: string;
  checkedInAtIso: string | null;
  boardingOtp: string;
  otpVerified: boolean;
  milestoneIndex: number;
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface CommuteHistoryEntry {
  id: string;
  provider: ActiveCommuteTrip['provider'];
  vehicleNumber: string;
  driverName: string;
  completedAtIso: string;
  notifiedContact: string;
}

export const COMMUTE_MILESTONES = [
  'Safe Cab Bay · Gate 2',
  'ORR Bellandur Junction',
  'Koramangala 80ft Rd',
  'Home Drop Verified',
] as const;

export const DEFAULT_EMERGENCY_CONTACT: EmergencyContact = {
  name: 'Ritu Gupta',
  relation: 'Family',
  phone: '+91-98765-43210',
};

export function verifyBoardingOtp(enteredOtp: string, expectedOtp: string): boolean {
  const clean = enteredOtp.trim();
  return /^\d{4}$/.test(clean) && clean === expectedOtp;
}

export function advanceCommuteMilestone(trip: ActiveCommuteTrip): ActiveCommuteTrip {
  const maxIdx = COMMUTE_MILESTONES.length - 1;
  const nextIdx = Math.min(maxIdx, trip.milestoneIndex + 1);
  if (nextIdx >= maxIdx) {
    return markTripReachedHome(trip);
  }
  return {
    ...trip,
    status: 'EN_ROUTE',
    otpVerified: true,
    milestoneIndex: nextIdx,
    etaMinutes: Math.max(4, (maxIdx - nextIdx) * 8),
  };
}

export function createCommuteHistoryEntry(
  trip: ActiveCommuteTrip,
  contact: EmergencyContact,
): CommuteHistoryEntry {
  return {
    id: `trip-log-${Date.now()}`,
    provider: trip.provider,
    vehicleNumber: trip.vehicleNumber,
    driverName: trip.driverName,
    completedAtIso: new Date().toISOString(),
    notifiedContact: `${contact.name} (${contact.relation})`,
  };
}

/**
 * Security invariant: strictly allow HTTPS live-ride tracking links only.
 * Rejects javascript:, data:, http:, or malformed URLs.
 */
export function isSafeHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function createCultureBeacon(
  input: { kind: BeaconKind; title: string; location: string; startsIn: string },
  hostName: string,
): CultureBeaconItem {
  return {
    id: `beacon-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    kind: input.kind,
    title: input.title.trim(),
    location: input.location.trim(),
    hostName,
    startsIn: input.startsIn.trim() || 'Now',
    attendees: [hostName],
  };
}

export function toggleBeaconRsvp(
  beacons: CultureBeaconItem[],
  beaconId: string,
  userName: string,
): CultureBeaconItem[] {
  return beacons.map((b) => {
    if (b.id !== beaconId) return b;
    const joined = b.attendees.includes(userName);
    return {
      ...b,
      attendees: joined
        ? b.attendees.filter((a) => a !== userName)
        : [...b.attendees, userName],
    };
  });
}

export function reserveCarpoolSeat(
  rides: CarpoolRide[],
  rideId: string,
  userName: string,
): CarpoolRide[] {
  return rides.map((ride) => {
    if (ride.id !== rideId) return ride;
    if (ride.riders.includes(userName)) return ride;
    if (ride.riders.length >= ride.totalSeats) return ride;
    return { ...ride, riders: [...ride.riders, userName] };
  });
}

export function releaseCarpoolSeat(
  rides: CarpoolRide[],
  rideId: string,
  userName: string,
): CarpoolRide[] {
  return rides.map((ride) => {
    if (ride.id !== rideId) return ride;
    return { ...ride, riders: ride.riders.filter((r) => r !== userName) };
  });
}

export function markTripReachedHome(trip: ActiveCommuteTrip): ActiveCommuteTrip {
  return {
    ...trip,
    status: 'REACHED_HOME',
    etaMinutes: 0,
    liveShareUrl: null,
    otpVerified: true,
    milestoneIndex: COMMUTE_MILESTONES.length - 1,
    checkedInAtIso: new Date().toISOString(),
  };
}

export const INITIAL_BEACONS: CultureBeaconItem[] = [
  {
    id: 'beacon-sweets-1',
    kind: 'TREATS',
    title: 'Homemade Mysore Pak & Kaju Katli at Pantry!',
    location: 'Pantry & Treats · Floor 4',
    hostName: 'Meera Iyer',
    startsIn: 'Live now',
    attendees: ['Meera Iyer', 'Priya Nair', 'Arjun Mehta', 'Ananya Verma'],
  },
  {
    id: 'beacon-coffee-1',
    kind: 'COFFEE',
    title: 'Filter Coffee & Masala Chai Gupshup (10 mins)',
    location: 'Coffee Gupshup Lounge',
    hostName: 'Arjun Mehta',
    startsIn: 'In 5 mins',
    attendees: ['Arjun Mehta', 'Kabir Sharma'],
  },
  {
    id: 'beacon-event-1',
    kind: 'EVENT',
    title: 'Lightning Demo: Zero-Trust AWS Amplify Architecture',
    location: 'Glass War Room',
    hostName: 'Priya Nair',
    startsIn: '4:30 PM',
    attendees: ['Priya Nair', 'Rohan Kulkarni', 'Meera Iyer'],
  },
];

export const INITIAL_CARPOOLS: CarpoolRide[] = [
  {
    id: 'car-1',
    driverName: 'Kabir Sharma',
    driverTeam: 'Workplace Trust',
    corridor: 'Whitefield via Marathahalli & Brookefield',
    departureTime: '6:30 PM',
    vehicleLabel: 'Tata Nexon EV · KA-03-MN-7742',
    totalSeats: 3,
    riders: ['Priya Nair'],
  },
  {
    id: 'car-2',
    driverName: 'Ananya Verma',
    driverTeam: 'People Ops',
    corridor: 'Indiranagar 100ft Rd via Domlur Flyover',
    departureTime: '6:15 PM',
    vehicleLabel: 'Honda City · KA-01-HG-2291',
    totalSeats: 3,
    riders: ['Arjun Mehta', 'Meera Iyer'],
  },
  {
    id: 'car-3',
    driverName: 'Rohan Kulkarni',
    driverTeam: 'Platform Reliability',
    corridor: 'HSR Layout Sector 2 via Agara Lake',
    departureTime: '7:00 PM',
    vehicleLabel: 'Hyundai Creta · KA-05-JK-9104',
    totalSeats: 2,
    riders: [],
  },
];

export const INITIAL_COMPANY_CAB: ActiveCommuteTrip = {
  provider: 'COMPANY_CAB',
  driverName: 'Rajesh Gowda (Verified Partner)',
  vehicleNumber: 'KA-01-MJ-4821',
  pickupBay: 'Reception & Safe Cab Bay · Gate 2',
  etaMinutes: 24,
  liveShareUrl: 'https://track.floorpulse.example/cab/KA01MJ4821',
  status: 'BOARDING',
  verifiedMarshalPhone: '112 (Emergency Services — Direct Dial)',
  checkedInAtIso: null,
  boardingOtp: '4821',
  otpVerified: false,
  milestoneIndex: 0,
};
