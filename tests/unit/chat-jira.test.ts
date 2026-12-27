import { describe, expect, it } from 'vitest';
import {
  advanceJiraStatus,
  decryptChatMessage,
  encryptChatMessage,
  generateChannelAesKey,
  isValidIntegrationWebhook,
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
});
