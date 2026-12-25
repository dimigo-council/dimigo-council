// AI-written
// Generates apps/frontend/src/dimi-ui-kit/theme.generated.ts (the styled-components theme data)
// from DIMI UI KIT variable values.
import fs from 'node:fs';

const out =
  process.argv[2] ??
  new URL('../src/dimi-ui-kit/theme.generated.ts', import.meta.url).pathname;

const primitives = {
  'Primitive/Brand/200': '#ffcbe3',
  'Primitive/Brand/300': '#ffa6d2',
  'Primitive/Brand/400': '#fe74bf',
  'Primitive/Brand/Default': '#ff51b0',
  'Primitive/Brand/600': '#ed1380',
  'Primitive/Brand/700': '#c60363',
  'Primitive/Brand/800': '#b20359',
  'Primitive/Brand/DIMIGO': '#e83c77',
  'Primitive/Red/100': '#f9d6d6',
  'Primitive/Red/200': '#faafaf',
  'Primitive/Red/300': '#f77c7c',
  'Primitive/Red/400': '#ee5252',
  'Primitive/Red/Default': '#e43535',
  'Primitive/Red/600': '#c72e2e',
  'Primitive/Red/700': '#9d1515',
  'Primitive/Orange/100': '#ffe5bf',
  'Primitive/Orange/200': '#ffd699',
  'Primitive/Orange/300': '#ffc166',
  'Primitive/Orange/400': '#ffb13d',
  'Primitive/Orange/Default': '#ff9a05',
  'Primitive/Orange/600': '#e58406',
  'Primitive/Orange/700': '#c66d06',
  'Primitive/Orange/800': '#9a5505',
  'Primitive/Yellow/100': '#fff3bf',
  'Primitive/Yellow/200': '#ffec99',
  'Primitive/Yellow/300': '#ffe570',
  'Primitive/Yellow/400': '#ffdc40',
  'Primitive/Yellow/Default': '#ffd105',
  'Primitive/Yellow/600': '#e7b900',
  'Primitive/Yellow/700': '#cca003',
  'Primitive/Green/100': '#c6f7d2',
  'Primitive/Green/200': '#9aedaf',
  'Primitive/Green/300': '#7be094',
  'Primitive/Green/400': '#4bd679',
  'Primitive/Green/Default': '#1ebd45',
  'Primitive/Green/600': '#0cb235',
  'Primitive/Green/700': '#06992a',
  'Primitive/Green/800': '#04701f',
  'Primitive/Blue/100': '#bfe4ff',
  'Primitive/Blue/200': '#99d5ff',
  'Primitive/Blue/300': '#70c3ff',
  'Primitive/Blue/400': '#40afff',
  'Primitive/Blue/Default': '#0597ff',
  'Primitive/Blue/600': '#0474e3',
  'Primitive/Blue/700': '#0451d6',
  'Primitive/Neutral/0': '#ffffff',
  'Primitive/Neutral/50': '#fafafa',
  'Primitive/Neutral/100': '#f4f4f5',
  'Primitive/Neutral/200': '#e4e4e7',
  'Primitive/Neutral/300': '#d4d4d8',
  'Primitive/Neutral/400': '#a1a1aa',
  'Primitive/Neutral/500': '#71717a',
  'Primitive/Neutral/600': '#52525b',
  'Primitive/Neutral/700': '#3f3f46',
  'Primitive/Neutral/800': '#27272a',
  'Primitive/Neutral/900': '#18181b',
  'Primitive/Neutral/950': '#09090b',
  'Primitive/Neutral/1000': '#000000',
  'Primitive/Cool Neutral/0': '#ffffff',
  'Primitive/Cool Neutral/50': '#f6f6fa',
  'Primitive/Cool Neutral/100': '#e8ecf5',
  'Primitive/Cool Neutral/200': '#d8dced',
  'Primitive/Cool Neutral/300': '#c0c2da',
  'Primitive/Cool Neutral/400': '#9a9bbb',
  'Primitive/Cool Neutral/500': '#787a9c',
  'Primitive/Cool Neutral/600': '#5f607f',
  'Primitive/Cool Neutral/700': '#4a4a64',
  'Primitive/Cool Neutral/800': '#333347',
  'Primitive/Cool Neutral/900': '#20202e',
  'Primitive/Cool Neutral/950': '#12131d',
};

// Semantic colors: [light, dark]. A string is an alias; [name, pct] is an alias at that opacity.
const OP = 20; // Core/Status/Translucent/Opacity
const semantic = {
  'Core/Status/Accent': ['Primitive/Brand/DIMIGO', 'Primitive/Brand/DIMIGO'],
  'Core/Status/Negative': ['Primitive/Red/Default', 'Primitive/Red/Default'],
  'Core/Status/Warning': [
    'Primitive/Yellow/Default',
    'Primitive/Yellow/Default',
  ],
  'Core/Status/Positive': [
    'Primitive/Green/Default',
    'Primitive/Green/Default',
  ],
  'Core/Status/Info': ['Primitive/Blue/Default', 'Primitive/Blue/Default'],
  'Core/Status/Translucent/Accent': [
    ['Core/Status/Accent', OP],
    ['Core/Status/Accent', OP],
  ],
  'Core/Status/Translucent/Negative': [
    ['Primitive/Red/Default', OP],
    ['Primitive/Red/Default', OP],
  ],
  'Core/Status/Translucent/Warning': [
    ['Primitive/Yellow/Default', OP],
    ['Primitive/Yellow/Default', OP],
  ],
  'Core/Status/Translucent/Positive': [
    ['Primitive/Green/Default', OP],
    ['Primitive/Green/Default', OP],
  ],
  'Core/Status/Translucent/Info': [
    ['Core/Status/Info', OP],
    ['Core/Status/Info', OP],
  ],
  'Core/Glyph/Primary': ['Primitive/Cool Neutral/900', 'Primitive/Neutral/100'],
  'Core/Glyph/Secondary': [
    ['Core/Glyph/Primary', 70],
    ['Core/Glyph/Primary', 70],
  ],
  'Core/Glyph/Tertiary': [
    ['Core/Glyph/Primary', 50],
    ['Core/Glyph/Primary', 50],
  ],
  'Core/Glyph/Quaternary': [
    ['Core/Glyph/Primary', 30],
    ['Core/Glyph/Primary', 30],
  ],
  // Colored text and icons straight on a page or card
  'Core/Glyph/Accent': ['Primitive/Brand/700', 'Primitive/Brand/400'],
  'Core/Glyph/Negative': ['Primitive/Red/600', 'Primitive/Red/300'],
  'Core/Glyph/Inverted/Primary': [
    'Primitive/Neutral/100',
    'Primitive/Cool Neutral/900',
  ],
  'Core/Glyph/Inverted/Secondary': [
    ['Core/Glyph/Inverted/Primary', 70],
    ['Core/Glyph/Inverted/Primary', 70],
  ],
  'Core/Glyph/Inverted/Tertiary': [
    ['Core/Glyph/Inverted/Primary', 50],
    ['Core/Glyph/Inverted/Primary', 50],
  ],
  'Core/Glyph/Inverted/Quaternary': [
    ['Core/Glyph/Inverted/Primary', 30],
    ['Core/Glyph/Inverted/Primary', 30],
  ],
  'Core/Glyph/Inverted/Accent': ['Primitive/Brand/600', 'Primitive/Brand/600'],
  'Core/OnColor/Primary': ['Primitive/Neutral/0', 'Primitive/Neutral/0'],
  'Core/OnColor/Secondary': [
    ['Core/OnColor/Primary', 85],
    ['Core/OnColor/Primary', 85],
  ],
  'Core/OnColor/Tertiary': [
    ['Core/OnColor/Primary', 70],
    ['Core/OnColor/Primary', 70],
  ],
  'Core/OnColor/Quaternary': [
    ['Core/OnColor/Primary', 50],
    ['Core/OnColor/Primary', 50],
  ],
  // Text and icons on a Core/Status/Translucent tint
  'Core/OnTranslucent/Accent': ['Primitive/Brand/800', 'Primitive/Brand/400'],
  'Core/OnTranslucent/Negative': ['Primitive/Red/700', 'Primitive/Red/300'],
  'Core/OnTranslucent/Warning': [
    'Primitive/Orange/800',
    'Primitive/Yellow/Default',
  ],
  'Core/OnTranslucent/Positive': [
    'Primitive/Green/800',
    'Primitive/Green/Default',
  ],
  'Core/OnTranslucent/Info': ['Primitive/Blue/700', 'Primitive/Blue/400'],
  'Core/Line': [
    ['Primitive/Cool Neutral/500', 32],
    ['Primitive/Cool Neutral/500', 32],
  ],
  'Core/Outline': [
    ['Primitive/Cool Neutral/500', 12],
    ['Primitive/Cool Neutral/500', 24],
  ],
  'Core/Shadow': [
    ['Primitive/Neutral/1000', 6],
    ['Primitive/Cool Neutral/0', 6],
  ],
  'Background/Primary': [
    'Primitive/Cool Neutral/0',
    'Primitive/Cool Neutral/950',
  ],
  'Background/Secondary': [
    'Primitive/Cool Neutral/50',
    'Primitive/Cool Neutral/900',
  ],
  'Background/Tertiary': [
    'Primitive/Cool Neutral/200',
    'Primitive/Cool Neutral/800',
  ],
  'Background/Inverted/Primary': [
    'Primitive/Neutral/1000',
    'Primitive/Neutral/0',
  ],
  'Background/Inverted/Secondary': [
    'Primitive/Neutral/950',
    'Primitive/Cool Neutral/50',
  ],
  'Background/Inverted/Tertiary': [
    'Primitive/Neutral/900',
    'Primitive/Cool Neutral/200',
  ],
  'Components/Fill/Primary': [
    'Primitive/Neutral/100',
    'Primitive/Cool Neutral/900',
  ],
  'Components/Fill/Secondary': [
    'Primitive/Neutral/200',
    'Primitive/Cool Neutral/800',
  ],
  'Components/Fill/Tertiary': [
    'Primitive/Neutral/300',
    'Primitive/Cool Neutral/700',
  ],
  'Components/Fill/Accent': ['Primitive/Brand/700', 'Primitive/Brand/700'],
  'Components/Fill/Negative': ['Primitive/Red/600', 'Primitive/Red/600'],
  'Components/Fill/Info': ['Primitive/Blue/600', 'Primitive/Blue/600'],
  'Components/Fill/Inverted/Primary': [
    'Primitive/Cool Neutral/900',
    'Primitive/Neutral/100',
  ],
  'Components/Fill/Inverted/Secondary': [
    'Primitive/Cool Neutral/800',
    'Primitive/Neutral/200',
  ],
  'Components/Fill/Inverted/Tertiary': [
    'Primitive/Cool Neutral/700',
    'Primitive/Neutral/300',
  ],
  'Components/Interaction/Hover': [
    ['Core/Glyph/Primary', 8],
    ['Core/Glyph/Primary', 8],
  ],
  'Components/Interaction/Focused': [
    ['Core/Glyph/Primary', 12],
    ['Core/Glyph/Primary', 12],
  ],
  'Components/Interaction/Pressed': [
    ['Core/Glyph/Primary', 16],
    ['Core/Glyph/Primary', 16],
  ],
  'Components/Interaction/Inverted/Hover': [
    ['Core/Glyph/Inverted/Primary', 8],
    ['Core/Glyph/Inverted/Primary', 8],
  ],
  'Components/Interaction/Inverted/Focused': [
    ['Core/Glyph/Inverted/Primary', 12],
    ['Core/Glyph/Inverted/Primary', 12],
  ],
  'Components/Interaction/Inverted/Pressed': [
    ['Core/Glyph/Inverted/Primary', 16],
    ['Core/Glyph/Inverted/Primary', 16],
  ],
  'Components/Translucent/Primary': [
    ['Primitive/Cool Neutral/700', 24],
    ['Primitive/Cool Neutral/500', 28],
  ],
  'Components/Translucent/Secondary': [
    ['Primitive/Cool Neutral/700', 16],
    ['Primitive/Cool Neutral/500', 22],
  ],
  'Components/Translucent/Tertiary': [
    ['Primitive/Cool Neutral/700', 12],
    ['Primitive/Cool Neutral/500', 16],
  ],
  'Components/Translucent/Interactive': [
    ['Primitive/Neutral/0', 96],
    ['Primitive/Neutral/0', 12],
  ],
};

// Typography sizes and line heights in px
const typeNames = [
  'Display',
  'Title',
  'Headline',
  'Body',
  'Callout',
  'Footnote',
  'Caption',
  'Paragraph Large',
  'Paragraph Small',
];
const sizes = [48, 24, 20, 16, 14, 12, 11, 16, 14];
const lines = [60, 34, 28, 24, 20, 18, 16, 28.8, 24];

const component = {
  'Radius/None': 0,
  'Radius/XS': 2,
  'Radius/S': 4,
  'Radius/M': 6,
  'Radius/L': 8,
  'Radius/XL': 10,
  'Radius/2XL': 12,
  'Radius/3XL': 14,
  'Radius/Circle': 1000,
  'Spacing/50': 2,
  'Spacing/100': 4,
  'Spacing/150': 6,
  'Spacing/200': 8,
  'Spacing/300': 12,
  'Spacing/400': 16,
  'Spacing/500': 20,
  'Spacing/550': 24,
  'Spacing/600': 28,
  'Spacing/700': 32,
  'Spacing/750': 36,
  'Spacing/800': 40,
  'Spacing/850': 48,
  'Spacing/900': 64,
  'Spacing/950': 72,
  'Spacing/1000': 80,
};
// Components/Disabled/Opacity, in percent
const disabledOpacity = 30;

// Text styles: [type key, weight]. Letter spacing is in percent of font size.
const weights = { Weak: 400, Regular: 500, Strong: 700 }; // as rendered by the kit's text styles (Regular / Medium / Bold)
const tracking = {
  Display: -3,
  Title: -2,
  Headline: -2,
  Body: -2,
  Callout: -1,
  Footnote: 0,
  Caption: 0,
  'Paragraph Large': -3,
  'Paragraph Small': -3,
};
const styleRows = [];
for (const t of typeNames.filter((n) => !n.startsWith('Paragraph')))
  for (const w of ['Weak', 'Regular', 'Strong'])
    styleRows.push([`${t}/${w}`, t, weights[w]]);
styleRows.push(
  ['Paragraph/Small', 'Paragraph Small', 400],
  ['Paragraph/Large', 'Paragraph Large', 400],
);

/* ---------- Resolve ---------- */

// "Core/OnColor/Primary" -> ['core', 'onColor', 'primary']; "Primitive/Cool Neutral/50" -> ['primitive', 'coolNeutral', '50']
const camel = (seg) =>
  /^\d+$/.test(seg)
    ? seg
    : seg
        .split(/\s+/)
        .map((w) => (/^[A-Z0-9]+$/.test(w) ? w.toLowerCase() : w))
        .map((w, i) =>
          i === 0
            ? w.charAt(0).toLowerCase() + w.slice(1)
            : w.charAt(0).toUpperCase() + w.slice(1),
        )
        .join('');
const keyPath = (name) => name.split('/').map(camel);

const hexToRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Resolves a color to [r, g, b, alpha]. A color-mix with transparent in sRGB keeps the
// channels and scales the alpha, so aliases at an opacity become concrete rgba values.
function resolve(x, mode) {
  if (typeof x !== 'string') {
    const [r, g, b, a] = resolve(x[0], mode);
    return [r, g, b, a * (x[1] / 100)];
  }
  if (x in primitives) return [...hexToRgb(primitives[x]), 1];
  if (x in semantic) return resolve(semantic[x][mode], mode);
  throw new Error(`unknown color ${x}`);
}
const format = ([r, g, b, a]) => {
  const alpha = +a.toFixed(4);
  if (alpha === 1)
    return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const setPath = (obj, path, value) => {
  let o = obj;
  for (const k of path.slice(0, -1)) o = o[k] ??= {};
  o[path.at(-1)] = value;
  return obj;
};

const colorSet = (mode) => {
  const o = {};
  for (const [k, hex] of Object.entries(primitives))
    setPath(o, keyPath(k), hex);
  for (const k of Object.keys(semantic))
    setPath(o, keyPath(k), format(resolve(k, mode)));
  return o;
};

const px = (n) => `${n}px`;
const typeScale = { size: {}, lineHeight: {} };
typeNames.forEach((n, i) => {
  typeScale.size[camel(n)] = px(sizes[i]);
  typeScale.lineHeight[camel(n)] = px(lines[i]);
});

const group = (prefix) => {
  const o = {};
  for (const [k, x] of Object.entries(component))
    if (k.startsWith(prefix + '/'))
      o[camel(k.slice(prefix.length + 1))] = px(x);
  return o;
};
const textStyleKey = (name) =>
  camel(name.replace('/', ' ').replace(/\s+(\w)/g, (_, c) => c.toUpperCase()));

const ts = (value, indent = 0) =>
  JSON.stringify(value, null, 2)
    .replace(/"([A-Za-z_$][\w$]*)":/g, '$1:')
    .replace(/"/g, "'")
    .replace(/\n/g, '\n' + ' '.repeat(indent));

const code = `// Generated by scripts/gen-kit-tokens.mjs from the DIMI UI KIT Figma variables
// (file wCj7sYTqdRcF8znZ3l0dEn). Do not edit by hand; change the kit and regenerate.
// Names follow the Figma variable paths: "Core/Glyph/Primary" -> colors.core.glyph.primary.
import type { CSSObject } from 'styled-components';

/** Color · Light */
export const lightColors = ${ts(colorSet(0))};

export type KitColors = typeof lightColors;

/** Color · Dark */
export const darkColors: KitColors = ${ts(colorSet(1))};

export const fontFamily =
  "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif";

/** Text styles render Weak 400 / Regular 500 / Strong 700. */
export const fontWeight = { weak: 400, regular: 500, strong: 700 } as const;

/** Font sizes and line heights per type role. */
export const typeScale = ${ts(typeScale)};

/** Letter spacing per type role, in em of the font size. */
export const letterSpacing = ${ts(
  Object.fromEntries(
    Object.entries(tracking).map(([k, n]) => [camel(k), `${n / 100}em`]),
  ),
)};

export const radius = ${ts(group('Radius'))};

export const spacing = ${ts(group('Spacing'))};

/** Components/Disabled/Opacity: a disabled component fades as a whole. */
export const disabledOpacity = ${disabledOpacity / 100};

/** The 23 kit text styles. */
export const textStyles = {
${styleRows
  .map(
    ([name, key, w]) => `  ${textStyleKey(name)}: {
    fontFamily,
    fontSize: typeScale.size.${camel(key)},
    lineHeight: typeScale.lineHeight.${camel(key)},
    fontWeight: ${w},
    letterSpacing: letterSpacing.${camel(key)},
  },`,
  )
  .join('\n')}
} satisfies Record<string, CSSObject>;

export type KitTextStyle = keyof typeof textStyles;
`;

fs.writeFileSync(out, code);
console.log('wrote', out, code.length);
