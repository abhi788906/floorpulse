import { describe, expect, it } from 'vitest';
import {
  computeActiveGameQuests,
  computeFacingDirection,
  findNearbyColleagues,
  getProximityDockSummary,
  parseGameChatCommand,
  pickNearbyColleagueReply,
} from '../../src/engine/gameHud';
import { INITIAL_COLLEAGUES } from '../../src/data/officeFloorplan';

describe('Playable RPG Map HUD Engine (Enter-to-Chat, Whispers, Proximity & Quests)', () => {
  it('parses proximity chat, /w whispers, /help flags, /sit, and 1-5 emotes', () => {
    expect(parseGameChatCommand('   ')).toEqual({ kind: 'EMPTY' });
    expect(parseGameChatCommand('Anyone up for chai?')).toEqual({
      kind: 'PROXIMITY',
      text: 'Anyone up for chai?',
    });
    expect(parseGameChatCommand('/w priya Can you review my IAM policy?')).toEqual({
      kind: 'WHISPER',
      targetQuery: 'priya',
      text: 'Can you review my IAM policy?',
    });
    expect(parseGameChatCommand('/help Terraform state lock 10m')).toEqual({
      kind: 'HELP_FLAG',
      topic: 'Terraform state lock 10m',
    });
    expect(parseGameChatCommand('/sit')).toEqual({ kind: 'SIT_OPEN_SEAT' });

    const wave = parseGameChatCommand('/wave');
    expect(wave.kind).toBe('EMOTE');
    if (wave.kind === 'EMOTE') {
      expect(wave.emote.key).toBe('1');
    }
  });

  it('finds nearby colleagues within 5 Manhattan tiles and excludes invisible/logged-out peers', () => {
    const customPeers = [
      ...INITIAL_COLLEAGUES,
      {
        ...INITIAL_COLLEAGUES[0],
        id: 'col-hidden',
        floorId: 'F4' as const,
        coords: { x: 6, y: 5 },
        status: 'INVISIBLE' as const,
      },
      {
        ...INITIAL_COLLEAGUES[0],
        id: 'col-logged-out',
        floorId: 'F4' as const,
        coords: { x: 6, y: 6 },
        status: 'LOGGED_OUT' as const,
      },
    ];
    const nearby = findNearbyColleagues(customPeers, 'F4', { x: 6, y: 5 }, 5);
    expect(nearby.some((c) => c.id === 'col-hidden')).toBe(false);
    expect(nearby.some((c) => c.id === 'col-logged-out')).toBe(false);
    expect(nearby.every((c) => c.floorId === 'F4')).toBe(true);
  });

  it('generates distinct per-colleague replies and never fakes replies for live humans', () => {
    const openPeers = INITIAL_COLLEAGUES.filter((c) => c.status === 'OPEN');
    const focusPeer = INITIAL_COLLEAGUES.find((c) => c.status === 'DEEP_FOCUS')!;
    const liveHuman = { ...openPeers[0], id: 'live-real-user-123' };

    expect(pickNearbyColleagueReply([focusPeer], 'hi')).toBeNull();
    expect(pickNearbyColleagueReply([liveHuman], 'Anyone want chai?')).toBeNull();

    const r1 = pickNearbyColleagueReply([openPeers[0]], 'Anyone want chai?');
    const r2 = pickNearbyColleagueReply([openPeers[1]], 'Anyone want chai?');
    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
    expect(r1?.reply).not.toBe(r2?.reply);
  });

  it('tracks cooperative quests without individual leaderboards', () => {
    const quests = computeActiveGameQuests({
      visitedRoomsCount: 3,
      proximityMessagesSent: 1,
      stickyNotesCount: 2,
      collectiveHelps: 3,
    });
    expect(quests).toHaveLength(4);
    expect(quests.every((q) => q.completed)).toBe(true);
  });

  it('computes 4-directional facing from tile movement deltas', () => {
    expect(computeFacingDirection({ x: 5, y: 5 }, { x: 6, y: 5 })).toBe('RIGHT');
    expect(computeFacingDirection({ x: 5, y: 5 }, { x: 4, y: 5 })).toBe('LEFT');
    expect(computeFacingDirection({ x: 5, y: 5 }, { x: 5, y: 4 })).toBe('UP');
    expect(computeFacingDirection({ x: 5, y: 5 }, { x: 5, y: 6 })).toBe('DOWN');
    expect(computeFacingDirection({ x: 5, y: 5 }, { x: 5, y: 5 }, 'LEFT')).toBe('LEFT');
  });

  it('builds a sorted proximity dock summary with closest peer and whisper command', () => {
    const f4Peers = INITIAL_COLLEAGUES.filter((c) => c.floorId === 'F4');
    const target = f4Peers[0];
    const summary = getProximityDockSummary(INITIAL_COLLEAGUES, 'F4', target.coords, 5);
    expect(summary.primaryPeer?.id).toBe(target.id);
    expect(summary.whisperCommand).toBe(`/w ${target.name.split(' ')[0].toLowerCase()} `);
    expect(summary.peers.length).toBeGreaterThanOrEqual(1);
  });
});
