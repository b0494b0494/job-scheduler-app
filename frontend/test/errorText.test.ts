import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorText } from '../utils/errorText.ts';

// Scenarios come from openspec/specs/interviews.
test('tells what to do when the server does not answer', () => {
  assert.match(errorText({ message: 'Failed to fetch' }), /読み込み直してください/);
});

test('keeps the message the server sent', () => {
  const error = { message: '先に話した内容が必要です。', data: { code: 'BAD_REQUEST' } };
  assert.equal(errorText(error), error.message);
});
