import { describe, expect, it } from 'vitest';
import {
  askReceptionGuideNpc,
  computeCollectiveAchievements,
  computeCompanionStage,
  searchKnowledgeLibrary,
} from '../../src/engine/workplaceRpg';

describe('FloorPulse 2.0 Cooperative Workplace RPG Engine', () => {
  it('evolves companion stages purely from collective team helps (zero individual scores)', () => {
    expect(computeCompanionStage(0).stage).toBe('HATCHLING');
    expect(computeCompanionStage(2).stage).toBe('EXPLORER');
    expect(computeCompanionStage(5).stage).toBe('GUIDE');
    expect(computeCompanionStage(9).stage).toBe('RADIANT');
  });

  it('answers new-joiner questions deterministically via Reception Guide NPC with route targets', () => {
    const laptop = askReceptionGuideNpc('Where do I go for a laptop?');
    expect(laptop.targetFloor).toBe('F1');
    expect(laptop.targetColleagueId).toBe('col-ananya');

    const iam = askReceptionGuideNpc('Who can help with IAM?');
    expect(iam.targetFloor).toBe('F4');
    expect(iam.targetColleagueId).toBe('col-priya');

    const privacy = askReceptionGuideNpc('How does privacy wipe work?');
    expect(privacy.answer).toContain('PostgreSQL 17');
  });

  it('searches the campus Knowledge Library by skill, category, and tags', () => {
    expect(searchKnowledgeLibrary('rls').length).toBeGreaterThanOrEqual(1);
    expect(searchKnowledgeLibrary('payroll').some((k) => k.id === 'kb-onboarding')).toBe(true);
    expect(searchKnowledgeLibrary('').length).toBeGreaterThanOrEqual(4);
  });

  it('unlocks collective cooperative achievements as teams explore and help each other', () => {
    const achs = computeCollectiveAchievements({
      visitedRoomsCount: 2,
      collectiveHelps: 4,
      hasActiveHelpFlag: true,
      stickyNotesCount: 2,
    });
    expect(achs.every((a) => a.unlocked)).toBe(true);
  });
});
