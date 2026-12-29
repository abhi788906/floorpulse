import type { PresenceStatus } from '../services/amplifyClient';

export const GRID_COLS = 20;
export const GRID_ROWS = 14;
export const METERS_PER_TILE = 1.5;

export type FloorId = 'F1' | 'F4' | 'F5';

/**
 * 0 = walkable floor
 * 1 = structural wall
 * 2 = glass partition
 * 3 = furniture / conference table
 */
export type TileType = 0 | 1 | 2 | 3;

export interface GridPoint {
  x: number;
  y: number;
}

export interface OfficeRoom {
  id: string;
  floorId: FloorId;
  name: string;
  shortLabel: string;
  bounds: { x: number; y: number; w: number; h: number };
  doorway: GridPoint;
  accent: 'cyan' | 'indigo' | 'amber' | 'emerald';
  description: string;
}

export interface FloorMeta {
  id: FloorId;
  label: string;
  subtitle: string;
  elevatorPoint: GridPoint;
}

export interface ColleaguePin {
  id: string;
  floorId: FloorId;
  name: string;
  initials: string;
  role: string;
  team: string;
  roomId: string;
  coords: GridPoint;
  status: PresenceStatus;
  statusNote: string;
  skills: string[];
  avatarGradient: [string, string];
}

export const ELEVATOR_POINT: GridPoint = { x: 18, y: 6 };

export const CAMPUS_FLOORS: FloorMeta[] = [
  {
    id: 'F1',
    label: 'Floor 1',
    subtitle: 'Lobby, People Ops & Safe Cab Bay',
    elevatorPoint: ELEVATOR_POINT,
  },
  {
    id: 'F4',
    label: 'Floor 4',
    subtitle: 'Cloud Engineering, Pantry & Coffee',
    elevatorPoint: ELEVATOR_POINT,
  },
  {
    id: 'F5',
    label: 'Floor 5',
    subtitle: 'Leadership, Townhall & Wellness',
    elevatorPoint: ELEVATOR_POINT,
  },
];

export const OFFICE_ROOMS: OfficeRoom[] = [
  // Floor 4 (Home Engineering Floor)
  {
    id: 'cloud-sec',
    floorId: 'F4',
    name: 'Cloud Sec Pod',
    shortLabel: 'CLOUD SEC POD',
    bounds: { x: 1, y: 1, w: 6, h: 4 },
    doorway: { x: 5, y: 5 },
    accent: 'cyan',
    description: 'DevSecOps, AWS IAM, Terraform & Platform Engineering bay.',
  },
  {
    id: 'war-room',
    floorId: 'F4',
    name: 'Glass War Room',
    shortLabel: 'GLASS WAR ROOM',
    bounds: { x: 8, y: 1, w: 6, h: 4 },
    doorway: { x: 10, y: 5 },
    accent: 'indigo',
    description: 'Architecture reviews, sprint demos & incident triage.',
  },
  {
    id: 'pantry',
    floorId: 'F4',
    name: 'Pantry & Treats',
    shortLabel: 'PANTRY TREATS',
    bounds: { x: 15, y: 1, w: 4, h: 4 },
    doorway: { x: 16, y: 5 },
    accent: 'amber',
    description: 'Homemade sweets, snacks, espresso machine & team treats.',
  },
  {
    id: 'coffee-lounge',
    floorId: 'F4',
    name: 'Coffee Gupshup Lounge',
    shortLabel: 'COFFEE GUPSHUP',
    bounds: { x: 1, y: 9, w: 6, h: 4 },
    doorway: { x: 4, y: 8 },
    accent: 'indigo',
    description: '10-minute chai/coffee breaks & cross-team gupshup.',
  },
  {
    id: 'product-bay',
    floorId: 'F4',
    name: 'Product & UX Studio',
    shortLabel: 'PRODUCT & UX',
    bounds: { x: 8, y: 9, w: 5, h: 4 },
    doorway: { x: 10, y: 8 },
    accent: 'cyan',
    description: 'Design systems, frontend craft & customer discovery.',
  },
  {
    id: 'focus-pods',
    floorId: 'F4',
    name: 'Quiet Focus Pods',
    shortLabel: 'QUIET PODS',
    bounds: { x: 14, y: 9, w: 5, h: 4 },
    doorway: { x: 16, y: 8 },
    accent: 'emerald',
    description: 'Acoustic booths for uninterrupted deep work & interviews.',
  },

  // Floor 1 (Ground Floor: Lobby, People Ops, Cab Bay)
  {
    id: 'it-desk',
    floorId: 'F1',
    name: 'IT & Hardware Bar',
    shortLabel: 'IT HELPDESK',
    bounds: { x: 1, y: 1, w: 6, h: 4 },
    doorway: { x: 5, y: 5 },
    accent: 'cyan',
    description: 'YubiKeys, laptop swaps, VPN & badge access.',
  },
  {
    id: 'people-ops',
    floorId: 'F1',
    name: 'People & Payroll Suite',
    shortLabel: 'PEOPLE & PAYROLL',
    bounds: { x: 8, y: 1, w: 6, h: 4 },
    doorway: { x: 10, y: 5 },
    accent: 'indigo',
    description: 'Payroll queries, benefits, relocation & onboarding.',
  },
  {
    id: 'chai-bar',
    floorId: 'F1',
    name: 'Ground Chai & Bakery',
    shortLabel: 'CHAI & BAKERY',
    bounds: { x: 15, y: 1, w: 4, h: 4 },
    doorway: { x: 16, y: 5 },
    accent: 'amber',
    description: 'Fresh filter coffee, samosas & afternoon snacks.',
  },
  {
    id: 'visitor-lounge',
    floorId: 'F1',
    name: 'Main Visitor Atrium',
    shortLabel: 'VISITOR ATRIUM',
    bounds: { x: 1, y: 9, w: 6, h: 4 },
    doorway: { x: 4, y: 8 },
    accent: 'indigo',
    description: 'Guest sign-in, welcome coffee & interview waiting area.',
  },
  {
    id: 'security-desk',
    floorId: 'F1',
    name: '24x7 Security Command',
    shortLabel: 'SECURITY DESK',
    bounds: { x: 8, y: 9, w: 5, h: 4 },
    doorway: { x: 10, y: 8 },
    accent: 'cyan',
    description: 'Campus safety marshals & emergency response.',
  },
  {
    id: 'cab-bay',
    floorId: 'F1',
    name: 'Safe Cab & Carpool Bay',
    shortLabel: 'SAFE CAB BAY',
    bounds: { x: 14, y: 9, w: 5, h: 4 },
    doorway: { x: 16, y: 8 },
    accent: 'emerald',
    description: 'Company cab pickup, Uber/Ola check-in & carpool meetup.',
  },

  // Floor 5 (Executive, Townhall & Wellness)
  {
    id: 'exec-suite',
    floorId: 'F5',
    name: 'Engineering Leadership',
    shortLabel: 'VP & STAFF ENG',
    bounds: { x: 1, y: 1, w: 6, h: 4 },
    doorway: { x: 5, y: 5 },
    accent: 'cyan',
    description: 'Architecture reviews, quarterly KPI alignment & mentoring.',
  },
  {
    id: 'townhall',
    floorId: 'F5',
    name: 'Townhall Auditorium',
    shortLabel: 'TOWNHALL STAGE',
    bounds: { x: 8, y: 1, w: 6, h: 4 },
    doorway: { x: 10, y: 5 },
    accent: 'indigo',
    description: 'All-hands demos, hackathons & guest engineering talks.',
  },
  {
    id: 'terrace',
    floorId: 'F5',
    name: 'Skyline Terrace',
    shortLabel: 'TERRACE DECK',
    bounds: { x: 15, y: 1, w: 4, h: 4 },
    doorway: { x: 16, y: 5 },
    accent: 'amber',
    description: 'Fresh air walk breaks & sunset team catchups.',
  },
  {
    id: 'mentorship',
    floorId: 'F5',
    name: 'Career & KPI Lounge',
    shortLabel: 'CAREER LOUNGE',
    bounds: { x: 1, y: 9, w: 6, h: 4 },
    doorway: { x: 4, y: 8 },
    accent: 'indigo',
    description: '1:1 promotion mindmap sessions & peer coaching.',
  },
  {
    id: 'strategy-room',
    floorId: 'F5',
    name: 'Product Strategy Room',
    shortLabel: 'STRATEGY ROOM',
    bounds: { x: 8, y: 9, w: 5, h: 4 },
    doorway: { x: 10, y: 8 },
    accent: 'cyan',
    description: 'Roadmap planning & customer discovery war room.',
  },
  {
    id: 'wellness',
    floorId: 'F5',
    name: 'Recharge & Wellness',
    shortLabel: 'WELLNESS ROOM',
    bounds: { x: 14, y: 9, w: 5, h: 4 },
    doorway: { x: 16, y: 8 },
    accent: 'emerald',
    description: 'Anti-burnout quiet lounge & screen-free recovery.',
  },
];

export function getRoomsForFloor(floorId: FloorId): OfficeRoom[] {
  return OFFICE_ROOMS.filter((r) => r.floorId === floorId);
}

/**
 * Generates the 20x14 top-down corporate architectural grid.
 * Row-major: grid[y][x]
 */
export function buildOfficeGrid(): TileType[][] {
  const grid: TileType[][] = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => 0 as TileType),
  );

  // Outer perimeter walls
  for (let x = 0; x < GRID_COLS; x += 1) {
    grid[0][x] = 1;
    grid[GRID_ROWS - 1][x] = 1;
  }
  for (let y = 0; y < GRID_ROWS; y += 1) {
    grid[y][0] = 1;
    grid[y][GRID_COLS - 1] = 1;
  }

  // Top rooms horizontal partition (y = 5) with 2-tile doorways
  for (let x = 1; x < GRID_COLS - 1; x += 1) {
    const isDoor =
      x === 5 || x === 6 || x === 10 || x === 11 || x === 16 || x === 17;
    if (!isDoor) {
      grid[5][x] = x >= 8 && x <= 13 ? 2 : 1;
    }
  }

  // Top vertical room dividers (x = 7 and x = 14)
  for (let y = 1; y <= 5; y += 1) {
    grid[y][7] = 2;
    grid[y][14] = 1;
  }

  // Bottom rooms horizontal partition (y = 8) with 2-tile doorways
  for (let x = 1; x < GRID_COLS - 1; x += 1) {
    const isDoor =
      x === 3 || x === 4 || x === 10 || x === 11 || x === 16 || x === 17;
    if (!isDoor) {
      grid[8][x] = x >= 8 && x <= 12 ? 2 : 1;
    }
  }

  // Bottom vertical room dividers (x = 7 and x = 13)
  for (let y = 8; y <= 12; y += 1) {
    grid[y][7] = 1;
    grid[y][13] = 2;
  }

  // Architectural desk / conference table obstacles (walk around them)
  grid[2][3] = 3;
  grid[2][4] = 3;
  grid[2][10] = 3;
  grid[2][11] = 3;
  grid[10][3] = 3;
  grid[10][10] = 3;

  return grid;
}

export const INITIAL_COLLEAGUES: ColleaguePin[] = [
  // Floor 4 (Engineering)
  {
    id: 'col-priya',
    floorId: 'F4',
    name: 'Priya Nair',
    initials: 'PN',
    role: 'Principal Cloud Architect',
    team: 'Cloud Security',
    roomId: 'cloud-sec',
    coords: { x: 2, y: 3 },
    status: 'OPEN',
    statusNote: 'Happy to review IAM least-privilege & Amplify Gen 3 Postgres RLS schemas',
    skills: ['AWS IAM', 'Terraform', 'Amplify', 'Security'],
    avatarGradient: ['#06b6d4', '#0284c7'],
  },
  {
    id: 'col-rohan',
    floorId: 'F4',
    name: 'Rohan Kulkarni',
    initials: 'RK',
    role: 'Staff SRE',
    team: 'Platform Reliability',
    roomId: 'war-room',
    coords: { x: 9, y: 3 },
    status: 'DEEP_FOCUS',
    statusNote: 'Incident postmortem writeup until 4:00 PM — async ping only',
    skills: ['Kubernetes', 'Observability', 'FinOps', 'CloudWatch'],
    avatarGradient: ['#ef4444', '#dc2626'],
  },
  {
    id: 'col-meera',
    floorId: 'F4',
    name: 'Meera Iyer',
    initials: 'MI',
    role: 'Engineering Manager',
    team: 'Developer Experience',
    roomId: 'pantry',
    coords: { x: 17, y: 2 },
    status: 'TREATS',
    statusNote: 'Brought homemade Mysore Pak & kaju katli to Floor 4 Pantry!',
    skills: ['KPI Coaching', 'Career Growth', 'Sweets', 'Agile'],
    avatarGradient: ['#f59e0b', '#d97706'],
  },
  {
    id: 'col-arjun',
    floorId: 'F4',
    name: 'Arjun Mehta',
    initials: 'AM',
    role: 'Senior Frontend Engineer',
    team: 'Product & UX',
    roomId: 'coffee-lounge',
    coords: { x: 2, y: 11 },
    status: 'COFFEE',
    statusNote: 'Filter coffee & chai gupshup in 5 mins — join in!',
    skills: ['React', 'TypeScript', 'Design Systems', 'Coffee'],
    avatarGradient: ['#38bdf8', '#0284c7'],
  },

  // Floor 1 (Ground: People Ops, IT, Safe Cab Bay)
  {
    id: 'col-ananya',
    floorId: 'F1',
    name: 'Ananya Verma',
    initials: 'AV',
    role: 'People & Payroll Lead',
    team: 'People Ops',
    roomId: 'people-ops',
    coords: { x: 9, y: 3 },
    status: 'OPEN',
    statusNote: 'Open desk on Floor 1 for payroll, relocation & benefits questions',
    skills: ['Payroll', 'HR Policy', 'Onboarding', 'Wellness'],
    avatarGradient: ['#14b8a6', '#0d9488'],
  },
  {
    id: 'col-kabir',
    floorId: 'F1',
    name: 'Kabir Sharma',
    initials: 'KS',
    role: 'Security Operations Lead',
    team: 'Workplace Trust',
    roomId: 'cab-bay',
    coords: { x: 16, y: 11 },
    status: 'CARPOOL',
    statusNote: '2 seats open to Whitefield / Indiranagar at 6:30 PM from Cab Bay',
    skills: ['Carpool', 'Safe Commute', 'DevSecOps', 'Compliance'],
    avatarGradient: ['#10b981', '#059669'],
  },
  {
    id: 'col-devika',
    floorId: 'F1',
    name: 'Devika Rao',
    initials: 'DR',
    role: 'IT & Zero-Trust Engineer',
    team: 'Corporate IT',
    roomId: 'it-desk',
    coords: { x: 2, y: 3 },
    status: 'OPEN',
    statusNote: 'Hardware YubiKeys & office Wi-Fi certificate onboarding ready',
    skills: ['YubiKey', 'Wi-Fi SSO', 'Laptops', 'Zero Trust'],
    avatarGradient: ['#06b6d4', '#0891b2'],
  },

  // Floor 5 (Leadership, Townhall & Wellness)
  {
    id: 'col-vikram',
    floorId: 'F5',
    name: 'Vikram Desai',
    initials: 'VD',
    role: 'VP of Engineering',
    team: 'Leadership',
    roomId: 'exec-suite',
    coords: { x: 2, y: 3 },
    status: 'OPEN',
    statusNote: 'Open office hours on Floor 5 for architecture & Staff promo chats',
    skills: ['Architecture', 'Promotion', 'Strategy', 'Leadership'],
    avatarGradient: ['#0284c7', '#0369a1'],
  },
  {
    id: 'col-neha',
    floorId: 'F5',
    name: 'Neha Kapoor',
    initials: 'NK',
    role: 'Principal Product Manager',
    team: 'Core Platform',
    roomId: 'strategy-room',
    coords: { x: 9, y: 11 },
    status: 'COFFEE',
    statusNote: 'Hosting Q1 roadmap chai catchup on Floor 5 Terrace Deck',
    skills: ['Roadmap', 'Customer Discovery', 'KPIs', 'Coffee'],
    avatarGradient: ['#f59e0b', '#b45309'],
  },
];
