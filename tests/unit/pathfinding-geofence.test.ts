import { describe, expect, it } from 'vitest';
import {
  buildOfficeGrid,
  CAMPUS_FLOORS,
  ELEVATOR_POINT,
  INITIAL_COLLEAGUES,
} from '../../src/data/officeFloorplan';
import {
  findShortestPath,
  isWalkable,
  resolveBeaconCoords,
  stepWalkableMove,
} from '../../src/engine/pathfinding';
import {
  DEFAULT_CAMPUS_PERIMETER,
  evaluateCampusGeofence,
  haversineMeters,
} from '../../src/engine/geofence';
import { createInitialGeofence } from '../../src/services/amplifyClient';

describe('A* Corporate Floorplan Pathfinding Engine', () => {
  const grid = buildOfficeGrid();

  it('routes cleanly from Cloud Sec Pod doorway to every colleague without crossing walls', () => {
    const start = { x: 6, y: 5 };
    expect(isWalkable(grid, start)).toBe(true);

    for (const colleague of INITIAL_COLLEAGUES) {
      const route = findShortestPath(grid, start, colleague.coords);
      expect(route.path.length).toBeGreaterThan(1);
      expect(route.steps).toBe(route.path.length - 1);
      expect(route.distanceMeters).toBeGreaterThan(0);
      expect(route.etaSeconds).toBeGreaterThanOrEqual(1);

      // Verify every single tile along the computed route is strictly walkable (no wall-clipping)
      for (const tile of route.path) {
        expect(isWalkable(grid, tile)).toBe(true);
      }

      // Verify contiguous Manhattan steps (no diagonal teleporting)
      for (let i = 1; i < route.path.length; i += 1) {
        const dx = Math.abs(route.path[i].x - route.path[i - 1].x);
        const dy = Math.abs(route.path[i].y - route.path[i - 1].y);
        expect(dx + dy).toBe(1);
      }
    }
  });

  it('returns an empty route when target is a structural wall or out of bounds', () => {
    const start = { x: 6, y: 5 };
    expect(findShortestPath(grid, start, { x: 0, y: 0 }).path).toEqual([]);
    expect(findShortestPath(grid, start, { x: 99, y: 99 }).path).toEqual([]);
  });

  it('returns zero-step route when start equals goal', () => {
    const result = findShortestPath(grid, { x: 6, y: 5 }, { x: 6, y: 5 });
    expect(result.steps).toBe(0);
    expect(result.path).toEqual([{ x: 6, y: 5 }]);
  });

  it('supports multi-floor routing via the shared East Elevator Core across F1, F4, and F5', () => {
    expect(CAMPUS_FLOORS.map((f) => f.id)).toEqual(['F1', 'F4', 'F5']);
    expect(isWalkable(grid, ELEVATOR_POINT)).toBe(true);

    const toLift = findShortestPath(grid, { x: 6, y: 5 }, ELEVATOR_POINT);
    expect(toLift.steps).toBeGreaterThan(0);

    for (const col of INITIAL_COLLEAGUES) {
      const fromLift = findShortestPath(grid, ELEVATOR_POINT, col.coords);
      expect(fromLift.path.length).toBeGreaterThan(1);
    }
  });

  it('enforces wall & desk collision during WASD / Arrow-key walking', () => {
    // At (6,5) doorway, moving DOWN into corridor (6,6) succeeds
    expect(stepWalkableMove(grid, { x: 6, y: 5 }, 'DOWN')).toEqual({ x: 6, y: 6 });
    // Moving RIGHT from (6,5) hits the vertical glass divider at (7,5) -> stays at (6,5)
    expect(stepWalkableMove(grid, { x: 6, y: 5 }, 'RIGHT')).toEqual({ x: 6, y: 5 });
    // At (1,1) top-left corner, moving UP hits outer wall (1,0) -> stays at (1,1)
    expect(stepWalkableMove(grid, { x: 1, y: 1 }, 'UP')).toEqual({ x: 1, y: 1 });
  });

  it('resolves Culture Beacon room locations onto strictly walkable map tiles', () => {
    const pantry = resolveBeaconCoords('Pantry & Treats · Floor 4');
    const coffee = resolveBeaconCoords('Coffee Gupshup Lounge');
    const warRoom = resolveBeaconCoords('Glass War Room');
    expect(isWalkable(grid, pantry)).toBe(true);
    expect(isWalkable(grid, coffee)).toBe(true);
    expect(isWalkable(grid, warRoom)).toBe(true);
  });
});

describe('Haversine GPS & Office Wi-Fi Geofence Privacy Engine', () => {
  it('computes zero distance for identical GPS coordinates', () => {
    expect(
      haversineMeters(DEFAULT_CAMPUS_PERIMETER.center, DEFAULT_CAMPUS_PERIMETER.center),
    ).toBe(0);
  });

  it('keeps opt-in presence active when inside campus radius and on office Wi-Fi', () => {
    const initial = createInitialGeofence();
    const nearDesk = {
      lat: DEFAULT_CAMPUS_PERIMETER.center.lat + 0.0003,
      lng: DEFAULT_CAMPUS_PERIMETER.center.lng + 0.0002,
    };
    const res = evaluateCampusGeofence(initial, nearDesk, true);
    expect(res.insidePerimeter).toBe(true);
    expect(res.distanceMeters).toBeLessThanOrEqual(DEFAULT_CAMPUS_PERIMETER.radiusMeters);
    expect(res.nextState.monitoringActive).toBe(true);
    expect(res.nextState.deskCoords).not.toBeNull();
  });

  it('immediately auto-disconnects and wipes coordinates when outside campus radius', () => {
    const initial = createInitialGeofence();
    const atHome = {
      lat: DEFAULT_CAMPUS_PERIMETER.center.lat + 0.01,
      lng: DEFAULT_CAMPUS_PERIMETER.center.lng + 0.01,
    };
    const res = evaluateCampusGeofence(initial, atHome, true);
    expect(res.insidePerimeter).toBe(false);
    expect(res.distanceMeters).toBeGreaterThan(DEFAULT_CAMPUS_PERIMETER.radiusMeters);
    expect(res.nextState.monitoringActive).toBe(false);
    expect(res.nextState.deskCoords).toBeNull();
  });

  it('immediately auto-disconnects when office Wi-Fi disconnects even near campus', () => {
    const initial = createInitialGeofence();
    const res = evaluateCampusGeofence(initial, DEFAULT_CAMPUS_PERIMETER.center, false);
    expect(res.insidePerimeter).toBe(false);
    expect(res.nextState.monitoringActive).toBe(false);
    expect(res.nextState.deskCoords).toBeNull();
  });
});
