import { describe, expect, it } from 'vitest';
import {
  advanceJiraStatus,
  decryptChatMessage,
  encryptChatMessage,
  generateChannelAesKey,
  isValidIntegrationWebhook,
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
});
