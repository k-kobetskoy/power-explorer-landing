import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';
import { handleShare } from '../server/share.js';
import { extensionId } from '../src/components/Download/releaseFiles.ts';
import { fakeD1, fakeKv } from './support/fake-cloudflare.js';
import fixture from './fixtures/share-record.json' with { type: 'json' };

const SITE = 'https://www.powerexplorer.net';
const ACCOUNT = fixture.account;
const accountNumber = (number) => number.toString(16).padStart(64, '0');
const dataOf = (length) => Buffer.alloc(length, 7).toString('base64url');

let env;
beforeEach(() => {
  env = { SHARE_KV: fakeKv(), SHARE_DB: fakeD1() };
});

function send(method, path, { body, ip = '203.0.113.1', origin, headers = {} } = {}) {
  const request = new Request(SITE + path, {
    method,
    body: typeof body === 'object' && !(body instanceof ReadableStream) ? JSON.stringify(body) : body,
    duplex: 'half',
    headers: { 'CF-Connecting-IP': ip, ...(origin && { Origin: origin }), ...headers },
  });
  return handleShare(request, env);
}

const create = ({ account = ACCOUNT, data = fixture.data, ...options } = {}) =>
  send('POST', '/api/share', { body: { data, ...(account && { account }) }, ...options });

async function statuses(count, options) {
  const result = [];
  for (let i = 0; i < count; i++) result.push((await create(options(i))).status);
  return result;
}

describe('create and read', () => {
  it('stores the bytes for one day and gives them back', async () => {
    const created = await create();
    assert.equal(created.status, 201);
    const { id, expiresAt } = await created.json();
    assert.match(id, /^[A-Za-z0-9]{8}$/);
    assert.ok(Math.abs(Date.parse(expiresAt) - Date.now() - 86_400_000) < 5_000);

    const stored = env.SHARE_KV.records.get(id);
    assert.equal(stored.expirationTtl, 86_400);
    assert.deepEqual(Buffer.from(stored.value), Buffer.from(fixture.data, 'base64url'));

    const read = await send('GET', `/api/share/${id}`);
    assert.equal(read.status, 200);
    assert.equal(read.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await read.json(), { data: fixture.data, expiresAt });
  });

  it('works without an account', async () => {
    assert.equal((await create({ account: null })).status, 201);
  });

  it('keeps no address, account or query text in the database', async () => {
    await create();
    const stored = JSON.stringify([env.SHARE_DB.rows('share_counts'), env.SHARE_DB.rows('share_salts')]);
    assert.ok(!stored.includes('203.0.113.1'));
    assert.ok(!stored.includes(ACCOUNT));
    assert.ok(!stored.includes(fixture.data.slice(0, 20)));
  });
});

describe('bad requests', () => {
  for (const [name, body] of [
    ['not JSON', 'data=abc'],
    ['empty', ''],
    ['null', 'null'],
    ['no data', {}],
    ['data that is not base64url', { data: 'ab+/' }],
    ['data of a length base64 cannot have', { data: 'A'.repeat(41) }],
    ['data shorter than IV and tag', { data: dataOf(27) }],
    ['an account that is not a hash', { data: dataOf(40), account: 'someone' }],
    ['an account that is null', { data: dataOf(40), account: null }],
  ]) {
    it(`answers 400 to ${name}`, async () => {
      assert.equal((await send('POST', '/api/share', { body })).status, 400);
      assert.equal(env.SHARE_KV.records.size, 0);
    });
  }

  it('takes 100 KB and answers 413 to one byte more', async () => {
    assert.equal((await create({ data: dataOf(102_400) })).status, 201);
    assert.equal((await create({ data: dataOf(102_401) })).status, 413);
    assert.equal(env.SHARE_KV.records.size, 1);
  });

  it('stops reading a body of unknown length that is too long', async () => {
    let sent = 0;
    const body = new ReadableStream({
      pull(controller) {
        sent++;
        controller.enqueue(new Uint8Array(64 * 1024).fill(65));
      },
    });
    assert.equal((await send('POST', '/api/share', { body })).status, 413);
    assert.ok(sent < 10);
  });

  it('answers 400 to a bad id and 404 to an unknown one', async () => {
    assert.equal((await send('GET', '/api/share/short')).status, 400);
    assert.equal((await send('GET', '/api/share/..%2F..%2Fx')).status, 400);
    assert.equal((await send('GET', '/api/share/AAAAAAAA')).status, 404);
    assert.equal((await send('GET', '/api/share/AAAAAAAA/more')).status, 404);
    assert.equal((await send('GET', '/api/other')).status, 404);
  });

  it('answers 405 to other methods', async () => {
    assert.equal((await send('GET', '/api/share')).status, 405);
    assert.equal((await send('DELETE', '/api/share/AAAAAAAA')).status, 405);
  });

  it('answers 404 once the day is over, even when KV still has the record', async () => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T10:00:00Z') });
    const { id } = await (await create()).json();
    mock.timers.setTime(Date.parse('2026-12-29T10:00:01Z'));
    assert.equal((await send('GET', `/api/share/${id}`)).status, 404);
    mock.timers.reset();
  });
});

describe('daily limits', () => {
  const full = (count, limit) => [...Array(limit).fill(201), ...Array(count - limit).fill(429)];

  it('allows 20 a day for an account, from any address', async () => {
    assert.deepEqual(await statuses(22, (i) => ({ ip: `198.51.100.${i}` })), full(22, 20));
  });

  it('allows 20 a day for an address without an account', async () => {
    assert.deepEqual(await statuses(22, () => ({ account: null })), full(22, 20));
    assert.equal((await create()).status, 201, 'an account on the same address still can');
  });

  it('allows 100 a day for an address, over all accounts', async () => {
    assert.deepEqual(await statuses(102, (i) => ({ account: accountNumber(i) })), full(102, 100));
    assert.equal((await create({ account: null })).status, 429);
    assert.equal((await create({ account: accountNumber(500), ip: '198.51.100.1' })).status, 201);
  });

  it('allows 900 a day in total', async () => {
    const results = await statuses(902, (i) => ({ account: accountNumber(i), ip: `10.0.${i >> 8}.${i % 256}` }));
    assert.deepEqual(results, full(902, 900));
  });

  it('takes every limit from the settings', async () => {
    env.SHARE_LIMIT_ACCOUNT = '2';
    assert.deepEqual(await statuses(3, () => ({})), [201, 201, 429]);

    env.SHARE_LIMIT_IP_ANONYMOUS = '1';
    assert.deepEqual(await statuses(2, () => ({ account: null, ip: '198.51.100.2' })), [201, 429]);

    env.SHARE_LIMIT_IP = '0';
    assert.equal((await create({ account: accountNumber(1), ip: '198.51.100.3' })).status, 429);

    delete env.SHARE_LIMIT_IP;
    env.SHARE_LIMIT_TOTAL = '3';
    assert.equal((await create({ account: accountNumber(2), ip: '198.51.100.4' })).status, 429);
  });

  it('uses the default for a setting that is not a number', async () => {
    env.SHARE_LIMIT_ACCOUNT = 'none';
    assert.equal((await create()).status, 201);
  });

  it('counts nothing for a refused link', async () => {
    env.SHARE_LIMIT_ACCOUNT = '1';
    await statuses(50, () => ({}));
    assert.deepEqual(env.SHARE_DB.rows('share_counts').map((row) => row.links), [1, 1, 1]);
  });

  it('does not exceed a limit when requests arrive together', async () => {
    const results = await Promise.all(Array.from({ length: 60 }, () => create()));
    assert.equal(results.filter((result) => result.status === 201).length, 20);
    assert.equal(results.filter((result) => result.status === 429).length, 40);
    assert.equal(env.SHARE_KV.records.size, 20);
    assert.deepEqual(env.SHARE_DB.rows('share_counts').map((row) => row.links), [20, 20, 20]);
  });

  it('says when to try again, then starts over and forgets the earlier day', async () => {
    mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T23:59:00Z') });
    env.SHARE_LIMIT_ACCOUNT = '1';
    await create();
    const refused = await create();
    assert.equal(refused.status, 429);
    assert.deepEqual(await refused.json(), { retryAt: '2026-12-29T00:00:00.000Z' });
    const [{ salt }] = env.SHARE_DB.rows('share_salts');

    mock.timers.setTime(Date.parse('2026-12-29T00:00:00Z'));
    assert.equal((await create()).status, 201);
    assert.deepEqual(env.SHARE_DB.rows('share_salts').map((row) => row.day), ['2026-12-29']);
    assert.notEqual(env.SHARE_DB.rows('share_salts')[0].salt, salt);
    assert.deepEqual([...new Set(env.SHARE_DB.rows('share_counts').map((row) => row.day))], ['2026-12-29']);
    mock.timers.reset();
  });

  it('counts an IPv6 /64 as one address', async () => {
    env.SHARE_LIMIT_IP_ANONYMOUS = '1';
    const from = async (ip) => (await create({ account: null, ip })).status;
    assert.equal(await from('2001:db8:1:2::1'), 201);
    assert.equal(await from('2001:0db8:0001:0002:ffff:ffff:ffff:ffff'), 429);
    assert.equal(await from('2001:db8:1:3::1'), 201);
    assert.equal(await from('2001:db8::1'), 201);
    assert.equal(await from('2001:db8:0:0:1::'), 429);
  });
});

describe('a store that is missing or fails', () => {
  for (const binding of ['SHARE_KV', 'SHARE_DB']) {
    it(`creates nothing without ${binding}`, async () => {
      delete env[binding];
      assert.equal((await create()).status, 503);
    });
  }

  it('reads nothing without SHARE_KV', async () => {
    delete env.SHARE_KV;
    assert.equal((await send('GET', '/api/share/AAAAAAAA')).status, 503);
  });

  it('answers 503, not "no limit", when D1 fails', async () => {
    env.SHARE_DB.batch = async () => {
      throw new Error('D1_ERROR: overloaded');
    };
    mock.method(console, 'error', () => {});
    assert.equal((await create()).status, 503);
    assert.equal(env.SHARE_KV.records.size, 0);
    mock.restoreAll();
  });

  it('answers 503 when KV fails', async () => {
    env.SHARE_KV.put = async () => {
      throw new Error('KV PUT failed: 429 Too Many Requests');
    };
    env.SHARE_KV.getWithMetadata = env.SHARE_KV.put;
    const logged = mock.method(console, 'error', () => {});
    assert.equal((await create()).status, 503);
    assert.equal((await send('GET', '/api/share/AAAAAAAA')).status, 503);
    assert.ok(!JSON.stringify(logged.mock.calls.map((call) => call.arguments)).includes(fixture.data.slice(0, 20)));
    mock.restoreAll();
  });
});

describe('other origins', () => {
  const allowed = [SITE, `chrome-extension://${extensionId}`, 'pe-app://bundle'];

  for (const origin of allowed) {
    it(`lets ${origin} read and create`, async () => {
      const preflight = await send('OPTIONS', '/api/share', { origin });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
      assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
      const created = await create({ origin });
      assert.equal(created.status, 201);
      assert.equal(created.headers.get('Access-Control-Allow-Origin'), origin);
    });
  }

  it('shows errors to an allowed origin', async () => {
    const refused = await create({ origin: 'pe-app://bundle', data: dataOf(102_401) });
    assert.equal(refused.headers.get('Access-Control-Allow-Origin'), 'pe-app://bundle');
  });

  for (const origin of ['https://evil.example', 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'null']) {
    it(`gives ${origin} no access and counts nothing for it`, async () => {
      const preflight = await send('OPTIONS', '/api/share', { origin });
      assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), null);
      // The request a form or a "simple" fetch can send without a preflight
      const created = await create({ origin, headers: { 'Content-Type': 'text/plain' } });
      assert.equal(created.status, 403);
      assert.equal(created.headers.get('Access-Control-Allow-Origin'), null);
      assert.equal((await send('GET', '/api/share/AAAAAAAA', { origin })).headers.get('Access-Control-Allow-Origin'), null);
      assert.equal(env.SHARE_KV.records.size, 0);
    });
  }

  it('lets a preview of the site use its own function', async () => {
    const request = new Request('https://abc123.example.pages.dev/api/share', {
      method: 'POST',
      body: JSON.stringify({ data: fixture.data }),
      headers: { Origin: 'https://abc123.example.pages.dev' },
    });
    assert.equal((await handleShare(request, env)).status, 201);
  });

  it('takes the list from the settings', async () => {
    env.SHARE_ORIGINS = 'chrome-extension://abc, https://other.example';
    assert.equal((await create({ origin: 'https://other.example' })).status, 201);
    assert.equal((await create({ origin: 'pe-app://bundle' })).status, 403);
  });
});
