import { METERS_PER_TILE, type GridPoint, type TileType } from '../data/officeFloorplan';

export interface RouteResult {
  path: GridPoint[];
  steps: number;
  distanceMeters: number;
  etaSeconds: number;
}

const WALKING_SPEED_MPS = 1.25;

function keyOf(p: GridPoint): string {
  return `${p.x},${p.y}`;
}

function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isWalkable(grid: TileType[][], point: GridPoint): boolean {
  if (point.y < 0 || point.y >= grid.length) return false;
  if (point.x < 0 || point.x >= grid[0].length) return false;
  return grid[point.y][point.x] === 0;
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
      return { path, steps, distanceMeters, etaSeconds };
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
