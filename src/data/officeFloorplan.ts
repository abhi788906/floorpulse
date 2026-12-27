import type { PresenceStatus } from '../services/amplifyClient';

export const GRID_COLS = 20;
export const GRID_ROWS = 14;
export const METERS_PER_TILE = 1.5;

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
  name: string;
  shortLabel: string;
  bounds: { x: number; y: number; w: number; h: number };
  doorway: GridPoint;
  accent: 'cyan' | 'indigo' | 'amber' | 'emerald';
  description: string;
}

export interface ColleaguePin {
  id: string;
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

export const OFFICE_ROOMS: OfficeRoom[] = [
  {
    id: 'cloud-sec',
    name: 'Cloud Sec Pod',
    shortLabel: 'CLOUD SEC POD',
    bounds: { x: 1, y: 1, w: 6, h: 4 },
    doorway: { x: 5, y: 5 },
    accent: 'cyan',
    description: 'DevSecOps, AWS IAM, Terraform & Platform Engineering bay.',
  },
  {
    id: 'war-room',
    name: 'Glass War Room',
    shortLabel: 'GLASS WAR ROOM',
    bounds: { x: 8, y: 1, w: 6, h: 4 },
    doorway: { x: 10, y: 5 },
    accent: 'indigo',
    description: 'Architecture reviews, sprint demos & incident triage.',
  },
  {
    id: 'pantry',
    name: 'Pantry & Treats',
    shortLabel: 'PANTRY TREATS',
    bounds: { x: 15, y: 1, w: 4, h: 4 },
    doorway: { x: 16, y: 5 },
    accent: 'amber',
    description: 'Homemade sweets, snacks, espresso machine & team treats.',
  },
  {
    id: 'coffee-lounge',
    name: 'Coffee Gupshup Lounge',
    shortLabel: 'COFFEE GUPSHUP',
    bounds: { x: 1, y: 9, w: 6, h: 4 },
    doorway: { x: 4, y: 8 },
    accent: 'indigo',
    description: '10-minute chai/coffee breaks & cross-team gupshup.',
  },
  {
    id: 'product-bay',
    name: 'Product & UX Studio',
    shortLabel: 'PRODUCT & UX',
    bounds: { x: 8, y: 9, w: 5, h: 4 },
    doorway: { x: 10, y: 8 },
    accent: 'cyan',
    description: 'Design systems, frontend craft & customer discovery.',
  },
  {
    id: 'cab-bay',
    name: 'Reception & Safe Cab Bay',
    shortLabel: 'SAFE CAB BAY',
    bounds: { x: 14, y: 9, w: 5, h: 4 },
    doorway: { x: 16, y: 8 },
    accent: 'emerald',
    description: 'Company cab pickup, Uber/ride check-in & carpool meetup.',
  },
];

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
  {
    id: 'col-priya',
    name: 'Priya Nair',
    initials: 'PN',
    role: 'Principal Cloud Architect',
    team: 'Cloud Security',
    roomId: 'cloud-sec',
    coords: { x: 2, y: 3 },
    status: 'OPEN',
    statusNote: 'Happy to review IAM least-privilege & Amplify Gen 2 schemas',
    skills: ['AWS IAM', 'Terraform', 'Amplify', 'Security'],
    avatarGradient: ['#06b6d4', '#3b82f6'],
  },
  {
    id: 'col-rohan',
    name: 'Rohan Kulkarni',
    initials: 'RK',
    role: 'Staff SRE',
    team: 'Platform Reliability',
    roomId: 'war-room',
    coords: { x: 9, y: 3 },
    status: 'DEEP_FOCUS',
    statusNote: 'Incident postmortem writeup until 4:00 PM — async ping only',
    skills: ['Kubernetes', 'Observability', 'FinOps', 'CloudWatch'],
    avatarGradient: ['#ef4444', '#f97316'],
  },
  {
    id: 'col-meera',
    name: 'Meera Iyer',
    initials: 'MI',
    role: 'Engineering Manager',
    team: 'Developer Experience',
    roomId: 'pantry',
    coords: { x: 17, y: 2 },
    status: 'TREATS',
    statusNote: 'Brought homemade Mysore Pak & kaju katli to Pantry!',
    skills: ['KPI Coaching', 'Career Growth', 'Sweets', 'Agile'],
    avatarGradient: ['#f59e0b', '#eab308'],
  },
  {
    id: 'col-arjun',
    name: 'Arjun Mehta',
    initials: 'AM',
    role: 'Senior Frontend Engineer',
    team: 'Product & UX',
    roomId: 'coffee-lounge',
    coords: { x: 2, y: 11 },
    status: 'COFFEE',
    statusNote: 'Filter coffee & chai gupshup in 5 mins — join in!',
    skills: ['React', 'TypeScript', 'Design Systems', 'Coffee'],
    avatarGradient: ['#6366f1', '#8b5cf6'],
  },
  {
    id: 'col-ananya',
    name: 'Ananya Verma',
    initials: 'AV',
    role: 'People & Payroll Lead',
    team: 'People Ops',
    roomId: 'product-bay',
    coords: { x: 9, y: 11 },
    status: 'OPEN',
    statusNote: 'Open desk for payroll, relocation & benefits questions',
    skills: ['Payroll', 'HR Policy', 'Onboarding', 'Wellness'],
    avatarGradient: ['#14b8a6', '#06b6d4'],
  },
  {
    id: 'col-kabir',
    name: 'Kabir Sharma',
    initials: 'KS',
    role: 'Security Operations Lead',
    team: 'Workplace Trust',
    roomId: 'cab-bay',
    coords: { x: 16, y: 11 },
    status: 'CARPOOL',
    statusNote: '2 seats open to Whitefield / Indiranagar at 6:30 PM',
    skills: ['Carpool', 'Safe Commute', 'DevSecOps', 'Compliance'],
    avatarGradient: ['#10b981', '#059669'],
  },
];
