import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TZ = 'UTC'; // the helpers use the local zone; fix it so the answers are the same on every machine
const { clockText, dayFraction, dayGroup, dayPart, exactTime, isoTime, lastDays, relativeTime, zoneWords } = await import('../src/time.ts');
const { groupByDay, ribbonDays } = await import('../src/features/home/logic.ts');

const NOW = Date.parse('2026-12-11T16:10:00Z'); // a Friday afternoon
const ago = (ms: number): number => NOW - ms;
const MIN = 60_000;
const H = 60 * MIN;

test('relative times read the way a person says them', () => {
  assert.equal(relativeTime(ago(10_000), NOW), 'just now');
  assert.equal(relativeTime(ago(MIN), NOW), '1 minute ago');
  assert.equal(relativeTime(ago(12 * MIN), NOW), '12 minutes ago');
  assert.equal(relativeTime(ago(3 * H), NOW), '3 hours ago');
  assert.equal(relativeTime(ago(8 * H), NOW), 'today at 8:10 am');
  assert.equal(relativeTime('2026-12-10T16:10:00Z', NOW), 'yesterday at 4:10 pm');
  assert.equal(relativeTime('2026-12-08T09:05:00Z', NOW), 'Tuesday at 9:05 am');
  assert.equal(relativeTime('2026-12-03T09:05:00Z', NOW), '3 Dec');
  assert.equal(relativeTime('2025-12-03T09:05:00Z', NOW), '3 Dec 2025');
  assert.equal(relativeTime(NOW + 5 * MIN, NOW), 'in 5 minutes');
  assert.equal(relativeTime(NOW + 40_000, NOW), 'just now', 'the minute clock lags the real one by under a minute');
  assert.equal(relativeTime('not a date', NOW), '');
});

test('the exact time names the day, the second and the time zone; the machine form is ISO', () => {
  assert.equal(exactTime(NOW + 5_000), 'Friday, 11 December 2026, 4:10:05 pm, Coordinated Universal Time');
  assert.equal(isoTime(NOW), '2026-12-11T16:10:00.000Z');
  assert.equal(isoTime('nope'), '');
  assert.equal(clockText(NOW), '4:10 pm');
});

test('a time zone is named in words, with its place when the name does not say it', () => {
  assert.equal(zoneWords(NOW, 'Asia/Kolkata'), 'India Standard Time (Kolkata)');
  assert.equal(zoneWords(NOW, 'Europe/Dublin'), 'Greenwich Mean Time (Dublin)');
  assert.equal(zoneWords(NOW, 'Asia/Calcutta'), 'India Standard Time (Kolkata)');
});

test('the day arc and the groups follow the local day', () => {
  assert.ok(Math.abs(dayFraction(NOW) - (16 * 60 + 10) / 1440) < 1e-9);
  assert.equal(dayPart(NOW), 'afternoon');
  assert.equal(dayPart(Date.parse('2026-12-11T05:30:00Z')), 'dawn');
  assert.equal(dayPart(Date.parse('2026-12-11T23:30:00Z')), 'night');
  assert.equal(dayGroup(ago(H), NOW), 'Today');
  assert.equal(dayGroup('2026-12-05T10:00:00Z', NOW), 'This week');
  assert.equal(dayGroup('2026-12-04T10:00:00Z', NOW), 'Earlier');
  const days = lastDays(NOW, 14);
  assert.equal(days.length, 14);
  assert.equal(new Date(days[13] ?? 0).toISOString(), '2026-12-11T00:00:00.000Z');
  assert.equal(new Date(days[0] ?? 0).toISOString(), '2026-11-28T00:00:00.000Z');
});

test('the Home ribbon puts each event on its own day and groups the list under Today, This week and Earlier', () => {
  const ev = [
    { id: 'a', kind: 'added' as const, at: '2026-12-11T09:00:00Z' },
    { id: 'b', kind: 'checked' as const, at: '2026-12-10T23:59:00Z' },
    { id: 'c', kind: 'person' as const, at: '2026-11-01T10:00:00Z' },
  ];
  const days = ribbonDays(ev, NOW, 14);
  assert.deepEqual(
    days.slice(-2).map((d) => d.events.map((e) => e.id)),
    [['b'], ['a']],
  );
  assert.equal(
    days.reduce((n, d) => n + d.events.length, 0),
    2,
    'an event older than two weeks is not on the ribbon',
  );
  assert.deepEqual(
    groupByDay(ev, NOW).map((g) => [g.group, g.events.map((e) => e.id).join('')]),
    [
      ['Today', 'a'],
      ['This week', 'b'],
      ['Earlier', 'c'],
    ],
  );
  assert.deepEqual(groupByDay([], NOW), []);
});
