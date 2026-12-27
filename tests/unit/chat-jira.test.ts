import { describe, expect, it } from 'vitest';
import {
  advanceJiraStatus,
  decryptChatMessage,
  encryptChatMessage,
  filterMessagesByHistoryAccess,
  generateChannelAesKey,
  INITIAL_MESSAGES,
  isValidIntegrationWebhook,
  resolveHistoryCutoffIso,
  summarizeReactions,
  toggleUserReaction,
} from '../../src/engine/chatCrypto';

describe('E2EE Team Chat (Web Crypto AES-256-GCM) & Integrations', () => {
  it('encrypts and decrypts chat messages with real AES-256-GCM without leaking plaintext', async () => {
    const key = await generateChannelAesKey();
    const secretText = 'Deploying FloorPulse PR #5 with zero GitHub keys!';
    const { ciphertextHex, ivHex } = await encryptChatMessage(secretText, key);

    expect(ivHex.length).toBe(24); // 12-byte GCM IV in hex
    expect(ciphertextHex).not.toContain('FloorPulse');
    expect(ciphertextHex.length).toBeGreaterThan(secretText.length);

    const decrypted = await decryptChatMessage(ciphertextHex, ivHex, key);
    expect(decrypted).toBe(secretText);
  });

  it('strictly validates HTTPS Slack/Teams/Jira integration webhooks', () => {
    expect(isValidIntegrationWebhook('https://hooks.slack.com/services/T00/B00/XYZ')).toBe(true);
    expect(isValidIntegrationWebhook('https://floorpulse.atlassian.net/rest/api/3')).toBe(true);
    expect(isValidIntegrationWebhook('http://insecure.slack.com/hook')).toBe(false);
    expect(isValidIntegrationWebhook('javascript:alert(1)')).toBe(false);
  });

  it('cycles Jira sprint ticket statuses cleanly across workflow columns', () => {
    expect(advanceJiraStatus('TODO')).toBe('IN_PROGRESS');
    expect(advanceJiraStatus('IN_PROGRESS')).toBe('IN_REVIEW');
    expect(advanceJiraStatus('IN_REVIEW')).toBe('DONE');
    expect(advanceJiraStatus('DONE')).toBe('TODO');
  });

  it('enforces WhatsApp 1-emoji-per-user reaction rule (replace or toggle off)', () => {
    const r1 = toggleUserReaction(undefined, 'Abhishek Gupta', '👍');
    expect(summarizeReactions(r1)).toEqual([{ emoji: '👍', count: 1 }]);

    // Picking a different emoji replaces the previous one instead of stacking
    const r2 = toggleUserReaction(r1, 'Abhishek Gupta', '🚀');
    expect(summarizeReactions(r2)).toEqual([{ emoji: '🚀', count: 1 }]);

    // Another colleague can add their own reaction cleanly
    const r3 = toggleUserReaction(r2, 'Priya Nair', '🚀');
    expect(summarizeReactions(r3)).toEqual([{ emoji: '🚀', count: 2 }]);

    // Clicking the same emoji again toggles it off
    const r4 = toggleUserReaction(r3, 'Abhishek Gupta', '🚀');
    expect(summarizeReactions(r4)).toEqual([{ emoji: '🚀', count: 1 }]);
  });

  it('enforces inviter-controlled group chat history visibility (NONE_FROM_NOW, LAST_24H, ALL_HISTORY, CUSTOM_SINCE)', () => {
    const now = new Date('2026-12-28T10:00:00.000Z');
    const oldMsg = { ...INITIAL_MESSAGES[0], id: 'old', sentAtIso: '2026-12-25T10:00:00.000Z' };
    const recentMsg = { ...INITIAL_MESSAGES[0], id: 'recent', sentAtIso: '2026-12-28T06:00:00.000Z' };
    const futureMsg = { ...INITIAL_MESSAGES[0], id: 'new', sentAtIso: '2026-12-28T10:05:00.000Z' };
    const list = [oldMsg, recentMsg, futureMsg];

    const noneCutoff = resolveHistoryCutoffIso('NONE_FROM_NOW', now);
    expect(filterMessagesByHistoryAccess(list, noneCutoff).map((m) => m.id)).toEqual(['new']);

    const dayCutoff = resolveHistoryCutoffIso('LAST_24H', now);
    expect(filterMessagesByHistoryAccess(list, dayCutoff).map((m) => m.id)).toEqual(['recent', 'new']);

    const allCutoff = resolveHistoryCutoffIso('ALL_HISTORY', now);
    expect(allCutoff).toBeNull();
    expect(filterMessagesByHistoryAccess(list, allCutoff).map((m) => m.id)).toEqual([
      'old',
      'recent',
      'new',
    ]);

    const customCutoff = resolveHistoryCutoffIso('CUSTOM_SINCE', now, '2026-12-27T00:00:00.000Z');
    expect(filterMessagesByHistoryAccess(list, customCutoff).map((m) => m.id)).toEqual([
      'recent',
      'new',
    ]);
  });
});
