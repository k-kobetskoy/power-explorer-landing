// @ts-check
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

/**
 * The content policy of /q/ allows the inline scripts that the built page has, and no others.
 * @type {import('astro').AstroIntegration}
 */
const sharedQueryPolicy = {
  name: 'shared-query-policy',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const page = await readFile(new URL('q/index.html', dir), 'utf8');
      const inline = page.matchAll(/<script(?![^>]*(?:\ssrc=|application\/ld\+json))[^>]*>([\s\S]*?)<\/script>/g);
      // A browser reads CRLF as LF before it hashes a script
      const hashes = [...inline].map(([, code]) =>
        `'sha256-${createHash('sha256').update(code.replaceAll('\r\n', '\n')).digest('base64')}'`);
      const headers = new URL('_headers', dir);
      await writeFile(headers, (await readFile(headers, 'utf8')).replace('__INLINE_SCRIPTS__', hashes.join(' ')));
    },
  },
};

/** The ready `css-variables` theme cannot tell XML tag names from attribute values. */
const codeTheme = {
  name: 'site',
  type: /** @type {const} */ ('dark'),
  colors: { 'editor.background': 'var(--deep)', 'editor.foreground': 'var(--code-text)' },
  tokenColors: [
    { scope: ['meta.tag', 'punctuation', 'entity.other.attribute-name'], settings: { foreground: 'var(--muted)' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--code-comment)' } },
    { scope: ['string', 'punctuation.definition.string'], settings: { foreground: 'var(--text)' } },
    { scope: ['entity.name', 'keyword', 'storage', 'constant'], settings: { foreground: 'var(--accent)' } },
  ],
};

// https://astro.build/config
export default defineConfig({
  site: 'https://www.powerexplorer.net',
  integrations: [sharedQueryPolicy],
  markdown: {
    shikiConfig: { theme: codeTheme },
  },
});
