import { describe, expect, it } from 'vitest';
import {
  CAMPUS_BLIND_GOAL_POOL,
  findBlindTopicMatches,
  hashGoalTopic,
  normalizeGoalTopic,
  PRESET_COLEARN_TOPICS,
} from '../../src/engine/kpiMatcher';

describe('FloorPulse Zero-Disclosure Blind KPI Matchmaking', () => {
  it('produces identical 64-char SHA-256 digests for equivalent normalized goal labels', async () => {
    const h1 = await hashGoalTopic('  AWS Solutions Architect Certification ');
    const h2 = await hashGoalTopic('aws-solutions-architect-certification');
    const h3 = await hashGoalTopic('Kubernetes Security Specialist');

    expect(normalizeGoalTopic('AWS Solutions Architect!!')).toBe('aws-solutions-architect');
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('reveals ZERO colleague IDs before the user explicitly opts in', () => {
    const awsTopic = PRESET_COLEARN_TOPICS[0];
    const matches = findBlindTopicMatches([awsTopic], [], CAMPUS_BLIND_GOAL_POOL);

    expect(matches).toHaveLength(1);
    expect(matches[0].anonymousMatchCount).toBe(3);
    expect(matches[0].isUserOptedIn).toBe(false);
    expect(matches[0].mutuallyRevealedPeerIds).toEqual([]);
  });

  it('enforces strict double opt-in: peers who have NOT opted in are NEVER revealed', () => {
    const awsTopic = PRESET_COLEARN_TOPICS[0];
    const matches = findBlindTopicMatches([awsTopic], [awsTopic.id], CAMPUS_BLIND_GOAL_POOL);

    expect(matches[0].isUserOptedIn).toBe(true);
    // Priya and Arjun opted in; Rohan has peerOptedIn: false and must NOT appear!
    expect(matches[0].mutuallyRevealedPeerIds).toContain('col-priya');
    expect(matches[0].mutuallyRevealedPeerIds).toContain('col-arjun');
    expect(matches[0].mutuallyRevealedPeerIds).not.toContain('col-rohan');
  });

  it('immediately hides all revealed colleagues when user revokes opt-in', () => {
    const awsTopic = PRESET_COLEARN_TOPICS[0];
    const optedIn = findBlindTopicMatches([awsTopic], [awsTopic.id], CAMPUS_BLIND_GOAL_POOL);
    expect(optedIn[0].mutuallyRevealedPeerIds.length).toBe(2);

    const revoked = findBlindTopicMatches([awsTopic], [], CAMPUS_BLIND_GOAL_POOL);
    expect(revoked[0].mutuallyRevealedPeerIds).toEqual([]);
  });
});
