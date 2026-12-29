// Reads a share link and the record the server keeps for it. All of it comes from another person.
// The app must read the same format: see test/fixtures/share-record.json.

const MAX_UNPACKED_BYTES = 1_048_576;
const HOST_NAME = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

export interface ShareLink {
  id: string;
  key: string;
}

export interface SharedQuery {
  xml: string;
  environmentHost?: string;
}

/** Null when the address is cut or changed. */
export function parseShareLink(pathname: string, hash: string): ShareLink | null {
  const id = pathname.match(/^\/q\/([A-Za-z0-9]{8})\/?$/)?.[1];
  const key = hash.match(/^#([A-Za-z0-9_-]{22})$/)?.[1];
  return id && key ? { id, key } : null;
}

export async function readRecord(data: string, key: string): Promise<SharedQuery> {
  const bytes = fromBase64Url(data);
  const aesKey = await crypto.subtle.importKey('raw', fromBase64Url(key), 'AES-GCM', false, ['decrypt']);
  const packed = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12), tagLength: 128 },
    aesKey,
    bytes.subarray(12),
  );
  const json = new TextDecoder('utf-8', { fatal: true }).decode(await unpack(packed));
  const record = JSON.parse(json);

  if (record?.v !== 1 || typeof record.xml !== 'string') throw new Error('Unknown record');
  if (record.environment !== undefined && typeof record.environment !== 'string') throw new Error('Unknown record');
  return { xml: record.xml, environmentHost: dataverseHost(record.environment) };
}

/** The rules of `parseEnvironmentUrl` in the app. Undefined for anything but an https Dataverse host. */
export function dataverseHost(address: string | undefined): string | undefined {
  const text = (address ?? '').trim();
  if (!text) return undefined;

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return undefined;
  }

  const host = url.hostname;
  const valid = url.protocol === 'https:' && !url.port && !url.username && !url.password
    && HOST_NAME.test(host) && host.endsWith('.dynamics.com');
  return valid ? host.replace('.api.', '.') : undefined;
}

/** Stops early, so a small record cannot fill the memory of the reader. */
async function unpack(packed: ArrayBuffer): Promise<Uint8Array> {
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_UNPACKED_BYTES) {
      await reader.cancel();
      throw new Error('The record is too large');
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
}
