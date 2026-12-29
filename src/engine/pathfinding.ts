import { METERS_PER_TILE, type GridPoint, type TileType } from '../data/officeFloorplan';

export interface RouteResult {
  path: GridPoint[];
  steps: number;
  distanceMeters: number;
  etaSeconds: number;
}

const WALKING_SPEED_MPS = 1.25;
const ROUTE_CACHE_MAX_ENTRIES = 128;
const routeCache = new Map<string, RouteResult>();

export function clearRouteCache(): void {
  routeCache.clear();
}

export function getRouteCacheSize(): number {
  return routeCache.size;
}

function gridSignature(grid: TileType[][]): string {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let hash = 2166136261 ^ (rows * 31 + cols);
  for (let y = 0; y < rows; y += 1) {
    const row = grid[y];
    for (let x = 0; x < cols; x += 1) {
      hash ^= row[x];
      hash = Math.imul(hash, 16777619);
    }
  }
  return `${rows}x${cols}:${(hash >>> 0).toString(16)}`;
}

function keyOf(p: GridPoint): string {
  return `${p.x},${p.y}`;
}

function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export type WalkDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export function isWalkable(grid: TileType[][], point: GridPoint): boolean {
  if (point.y < 0 || point.y >= grid.length) return false;
  if (point.x < 0 || point.x >= grid[0].length) return false;
  return grid[point.y][point.x] === 0;
}

/**
 * Single-tile WASD / Arrow-key step with strict wall, glass, and furniture collision.
 */
export function stepWalkableMove(
  grid: TileType[][],
  current: GridPoint,
  direction: WalkDirection,
): GridPoint {
  const delta: Record<WalkDirection, GridPoint> = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 },
  };
  const next: GridPoint = {
    x: current.x + delta[direction].x,
    y: current.y + delta[direction].y,
  };
  return isWalkable(grid, next) ? next : current;
}

/**
 * Maps a Culture Beacon's room location string onto a walkable Floor 4 tile
 * so live Pantry Sweets, Coffee Gupshup, and Events render directly on the map.
 */
export function resolveBeaconCoords(location: string): GridPoint {
  const loc = location.toLowerCase();
  if (loc.includes('pantry') || loc.includes('sweet') || loc.includes('treat')) {
    return { x: 16, y: 3 };
  }
  if (loc.includes('coffee') || loc.includes('chai') || loc.includes('lounge')) {
    return { x: 5, y: 11 };
  }
  if (loc.includes('war room') || loc.includes('glass') || loc.includes('event')) {
    return { x: 12, y: 3 };
  }
  if (loc.includes('cab') || loc.includes('reception')) {
    return { x: 15, y: 11 };
  }
  return { x: 10, y: 7 };
}

/**
 * Deterministic A* shortest-path router on the 2D corporate floorplan grid.
 * Routes strictly through walkable floor & doorway cells (TileType === 0).
 */
export function findShortestPath(
  grid: TileType[][],
  start: GridPoint,
  goal: GridPoint,
): RouteResult {
  if (!isWalkable(grid, start) || !isWalkable(grid, goal)) {
    return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
  }

  if (start.x === goal.x && start.y === goal.y) {
    return { path: [start], steps: 0, distanceMeters: 0, etaSeconds: 0 };
  }

  const cacheKey = `${gridSignature(grid)}|${start.x},${start.y}->${goal.x},${goal.y}`;
  const cached = routeCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    routeCache.delete(cacheKey);
    routeCache.set(cacheKey, cached);
    return {
      ...cached,
      path: cached.path.map((p) => ({ ...p })),
    };
  }

  const openSet: GridPoint[] = [start];
  const openKeys = new Set<string>([keyOf(start)]);
  const closedKeys = new Set<string>();
  const cameFrom = new Map<string, GridPoint>();
  const gScore = new Map<string, number>([[keyOf(start), 0]]);
  const fScore = new Map<string, number>([[keyOf(start), manhattan(start, goal)]]);

  const directions: GridPoint[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
  ];

  while (openSet.length > 0) {
    // Pick lowest fScore node
    let bestIdx = 0;
    let bestF = fScore.get(keyOf(openSet[0])) ?? Number.POSITIVE_INFINITY;
    for (let i = 1; i < openSet.length; i += 1) {
      const candidateF = fScore.get(keyOf(openSet[i])) ?? Number.POSITIVE_INFINITY;
      if (candidateF < bestF) {
        bestF = candidateF;
        bestIdx = i;
      }
    }

    const current = openSet.splice(bestIdx, 1)[0];
    const currentKey = keyOf(current);
    openKeys.delete(currentKey);

    if (current.x === goal.x && current.y === goal.y) {
      const path: GridPoint[] = [current];
      let cursorKey = currentKey;
      while (cameFrom.has(cursorKey)) {
        const prev = cameFrom.get(cursorKey)!;
        path.push(prev);
        cursorKey = keyOf(prev);
      }
      path.reverse();
      const steps = Math.max(0, path.length - 1);
      const distanceMeters = Math.round(steps * METERS_PER_TILE * 10) / 10;
      const etaSeconds = Math.max(1, Math.round(distanceMeters / WALKING_SPEED_MPS));
      const result: RouteResult = { path, steps, distanceMeters, etaSeconds };
      if (routeCache.size >= ROUTE_CACHE_MAX_ENTRIES) {
        const oldestKey = routeCache.keys().next().value;
        if (oldestKey !== undefined) routeCache.delete(oldestKey);
      }
      routeCache.set(cacheKey, {
        ...result,
        path: result.path.map((p) => ({ ...p })),
      });
      return result;
    }

    closedKeys.add(currentKey);
    const currentG = gScore.get(currentKey) ?? Number.POSITIVE_INFINITY;

    for (const dir of directions) {
      const neighbor: GridPoint = { x: current.x + dir.x, y: current.y + dir.y };
      const neighborKey = keyOf(neighbor);
      if (closedKeys.has(neighborKey) || !isWalkable(grid, neighbor)) {
        continue;
      }

      const tentativeG = currentG + 1;
      const existingG = gScore.get(neighborKey) ?? Number.POSITIVE_INFINITY;
      if (tentativeG < existingG) {
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeG);
        fScore.set(neighborKey, tentativeG + manhattan(neighbor, goal));
        if (!openKeys.has(neighborKey)) {
          openSet.push(neighbor);
          openKeys.add(neighborKey);
        }
      }
    }
  }

  return { path: [], steps: 0, distanceMeters: 0, etaSeconds: 0 };
}
