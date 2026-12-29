import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { dataverseHost, parseShareLink, readRecord } from '../src/components/SharedQuery/record.ts';
import fixture from './fixtures/share-record.json' with { type: 'json' };

/** A record with any content, packed and encrypted the way the app does it */
async function seal(content) {
  const json = typeof content === 'string' ? content : JSON.stringify(content);
  const packed = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey('raw', Buffer.from(fixture.key, 'base64url'), 'AES-GCM', false, ['encrypt']);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed);
  return Buffer.concat([iv, Buffer.from(sealed)]).toString('base64url');
}

const read = async (content) => readRecord(await seal(content), fixture.key);

describe('the shared example', () => {
  it('is read from its link', async () => {
    const url = new URL(fixture.link);
    assert.deepEqual(parseShareLink(url.pathname, url.hash), { id: fixture.id, key: fixture.key });
    assert.deepEqual(await readRecord(fixture.data, fixture.key), {
      xml: fixture.record.xml,
      environmentHost: fixture.environmentHost,
    });
  });

  it('shows how the app fingerprints an account', () => {
    const hash = createHash('sha256').update(`power-explorer-share:${fixture.homeAccountId}`).digest('hex');
    assert.equal(hash, fixture.account);
  });
});

describe('a link that is cut or changed', () => {
  const { id, key } = fixture;

  for (const [name, path, hash] of [
    ['no key', `/q/${id}`, ''],
    ['a short key', `/q/${id}`, `#${key.slice(0, -1)}`],
    ['a long key', `/q/${id}`, `#${key}.`],
    ['a short id', `/q/${id.slice(1)}`, `#${key}`],
    ['no id', '/q/', `#${key}`],
    ['more path', `/q/${id}/more`, `#${key}`],
  ]) {
    it(`is refused with ${name}`, () => assert.equal(parseShareLink(path, hash), null));
  }

  it('does not decrypt with another key', async () => {
    await assert.rejects(readRecord(fixture.data, 'A'.repeat(22)));
  });

  it('does not decrypt changed bytes', async () => {
    const bytes = Buffer.from(fixture.data, 'base64url');
    bytes[20] ^= 1;
    await assert.rejects(readRecord(bytes.toString('base64url'), fixture.key));
  });
});

describe('content from another person', () => {
  for (const [name, content] of [
    ['an unknown version', { v: 2, xml: '<fetch />' }],
    ['no version', { xml: '<fetch />' }],
    ['no query', { v: 1 }],
    ['a query that is not text', { v: 1, xml: ['<fetch />'] }],
    ['an address that is not text', { v: 1, xml: '<fetch />', environment: {} }],
    ['null', 'null'],
    ['text that is not JSON', '<fetch />'],
  ]) {
    it(`is refused: ${name}`, async () => {
      await assert.rejects(read(content));
    });
  }

  it('is unpacked up to 1 MB and no further', async () => {
    const overhead = JSON.stringify({ v: 1, xml: '' }).length;
    const largest = 'a'.repeat(1_048_576 - overhead);
    assert.equal((await read({ v: 1, xml: largest })).xml.length, largest.length);
    await assert.rejects(read({ v: 1, xml: `${largest}a` }), /too large/);
    await assert.rejects(read({ v: 1, xml: 'a'.repeat(50_000_000) }), /too large/);
  });

  it('keeps only a Dataverse address', async () => {
    const host = fixture.environmentHost;
    assert.equal(dataverseHost(host), host);
    assert.equal(dataverseHost(` https://${host}/main.aspx?x=1 `), host);
    for (const address of [
      `http://${host}`,
      `https://${host}:8443`,
      `https://user@${host}`,
      'https://example.test',
      'https://dynamics.com.example.test',
      'javascript:alert(1)',
      '',
      undefined,
    ]) {
      assert.equal(dataverseHost(address), undefined, address);
    }
    assert.equal((await read({ v: 1, xml: '<fetch />', environment: 'https://example.test' })).environmentHost, undefined);
  });
});
