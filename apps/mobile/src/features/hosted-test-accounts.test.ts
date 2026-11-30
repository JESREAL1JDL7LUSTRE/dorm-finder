import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readHostedTestAccounts } from './hosted-test-accounts';

const projectUrl = 'https://test-project.example';
const admin = { email: 'admin-test@silong.example', password: 'test-password-admin' };
const landlord = { email: 'landlord-test@silong.example', password: 'test-password-landlord' };
const config = JSON.stringify({ projectUrl, admin, landlord });

test('hosted test accounts are available only on the configured HTTPS backend', () => {
  assert.deepEqual(readHostedTestAccounts(projectUrl, config), { admin, landlord });
  assert.equal(readHostedTestAccounts('https://production.example', config), null);
  assert.equal(readHostedTestAccounts('http://test-project.example', config), null);
});

test('hosted shortcuts require both tester credentials', () => {
  assert.equal(readHostedTestAccounts(projectUrl, undefined), null);
  assert.equal(readHostedTestAccounts(projectUrl, 'invalid JSON'), null);
  assert.equal(readHostedTestAccounts(projectUrl, JSON.stringify({ projectUrl, admin })), null);
});
