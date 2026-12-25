// @ts-check
import { defineConfig } from 'astro/config';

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
  markdown: {
    shikiConfig: { theme: codeTheme },
  },
});
