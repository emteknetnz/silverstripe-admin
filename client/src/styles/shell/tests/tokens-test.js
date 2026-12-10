/* global jest, test, expect */

const fs = require('fs');
const path = require('path');

const shellDir = path.resolve(__dirname, '..');
const containersDir = path.resolve(__dirname, '../../../containers');

const LITERAL_COLOUR_PATTERNS = [
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/,
  /\b(?:rgba?|hsla?)\(/i,
  /\b(?:white|black|red|green|blue|yellow|orange|purple|gray|grey)\b/i,
];

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const readCss = (file) => stripComments(fs.readFileSync(path.join(shellDir, file), 'utf8'));

const declarations = (css) => {
  const found = [];
  const pattern = /([^:;{}]+):([^;}]*)[;}]/g;
  let match = pattern.exec(stripComments(css));
  while (match) {
    found.push({ prop: match[1].trim(), value: match[2].trim() });
    match = pattern.exec(stripComments(css));
  }
  return found;
};

const rootBlockBody = (css, selectorPattern) => {
  const blocks = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match = pattern.exec(css);
  while (match) {
    if (selectorPattern.test(match[1].trim())) {
      blocks.push(match[2]);
    }
    match = pattern.exec(css);
  }
  return blocks;
};

const declaredTokens = () => {
  const bodies = rootBlockBody(readCss('tokens.css'), /^:root$/);
  const tokens = new Set();
  bodies.forEach((body) => {
    const pattern = /(--ss-[a-z0-9-]+)\s*:/g;
    let match = pattern.exec(body);
    while (match) {
      tokens.add(match[1]);
      match = pattern.exec(body);
    }
  });
  return tokens;
};

const findCssFiles = (dir) => {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((files, entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'tests' ? files : files.concat(findCssFiles(full));
    }
    return entry.name.endsWith('.css') ? files.concat(full) : files;
  }, []);
};

const cssFiles = () => findCssFiles(shellDir).concat(findCssFiles(containersDir));

const isLiteralColour = (value) => LITERAL_COLOUR_PATTERNS.some((pattern) => pattern.test(value));

test('tokens.css declares the required tokens', () => {
  const tokens = declaredTokens();
  [
    '--ss-color-brand',
    '--ss-color-primary',
    '--ss-color-primary-hover',
    '--ss-color-primary-contrast',
    '--ss-color-success',
    '--ss-color-warning',
    '--ss-color-danger',
    '--ss-color-text',
    '--ss-color-text-muted',
    '--ss-color-bg',
    '--ss-color-surface',
    '--ss-color-border',
    '--ss-font-family-base',
    '--ss-font-size-base',
    '--ss-line-height-base',
    '--ss-space-1',
    '--ss-space-2',
    '--ss-space-3',
    '--ss-space-4',
    '--ss-radius',
    '--ss-focus-ring',
  ].forEach((name) => {
    expect(tokens.has(name)).toBe(true);
  });
});

test('no CSS file other than tokens.css holds a literal colour', () => {
  const files = cssFiles();
  const names = files.map((file) => path.basename(file));
  expect(names).toContain('bridge.css');
  expect(names).toContain('index.css');
  const offenders = [];
  files
    .filter((file) => path.basename(file) !== 'tokens.css')
    .forEach((file) => {
      declarations(fs.readFileSync(file, 'utf8')).forEach(({ prop, value }) => {
        if (isLiteralColour(value)) {
          offenders.push(`${path.basename(file)}: ${prop}: ${value}`);
        }
      });
    });
  expect(offenders).toEqual([]);
});

test('every var(--ss-*) read anywhere is declared in tokens.css', () => {
  const tokens = declaredTokens();
  const reads = [];
  cssFiles().forEach((file) => {
    const css = stripComments(fs.readFileSync(file, 'utf8'));
    const pattern = /var\(\s*(--ss-[a-z0-9-]+)/g;
    let match = pattern.exec(css);
    while (match) {
      reads.push(match[1]);
      match = pattern.exec(css);
    }
  });
  expect(reads.length).toBeGreaterThan(0);
  expect(reads.filter((name) => !tokens.has(name))).toEqual([]);
});

test('the bridge reads only tokens and sets the listed Bootstrap properties', () => {
  const css = readCss('bridge.css');
  const varReads = css.match(/var\(\s*[^)\s,]*/g) || [];
  expect(varReads.filter((read) => !/^var\(\s*--ss-/.test(read))).toEqual([]);
  const decls = declarations(css);
  expect(decls.filter(({ value }) => isLiteralColour(value))).toEqual([]);
  const props = new Set(decls.map(({ prop }) => prop));
  [
    '--bs-body-color',
    '--bs-body-bg',
    '--bs-body-font-family',
    '--bs-body-font-size',
    '--bs-body-line-height',
    '--bs-border-color',
    '--bs-link-color',
    '--bs-link-hover-color',
    '--bs-btn-bg',
    '--bs-btn-border-color',
    '--bs-btn-hover-bg',
    '--bs-btn-hover-border-color',
    '--bs-btn-color',
    '--bs-focus-ring-color',
  ].forEach((name) => {
    expect(props.has(name)).toBe(true);
  });
  const primaryBlocks = rootBlockBody(css, /\.btn-primary\b/);
  expect(primaryBlocks.length).toBeGreaterThan(0);
  expect(primaryBlocks.some((body) => declarations(body).some(({ prop }) => prop === '--bs-btn-bg')))
    .toBe(true);
});

test('the high-contrast set changes only token values', () => {
  const blocks = rootBlockBody(readCss('tokens.css'), /^:root\[data-ss-theme="high-contrast"\]$/);
  expect(blocks).toHaveLength(1);
  const decls = declarations(blocks[0]);
  expect(decls.length).toBeGreaterThan(0);
  const tokens = declaredTokens();
  decls.forEach(({ prop }) => {
    expect(prop.startsWith('--ss-')).toBe(true);
    expect(tokens.has(prop)).toBe(true);
  });
});

test('the style index imports tokens first, then the bridge', () => {
  const css = readCss('index.css');
  const targets = [];
  const pattern = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)['"]?\s*\)?\s*;/g;
  let match = pattern.exec(css);
  while (match) {
    targets.push(match[1]);
    match = pattern.exec(css);
  }
  expect(targets[0]).toMatch(/tokens\.css$/);
  expect(targets[1]).toMatch(/bridge\.css$/);
  targets.forEach((target) => {
    expect(fs.existsSync(path.resolve(shellDir, target))).toBe(true);
  });
});

const importTargets = () => {
  const css = readCss('index.css');
  const targets = [];
  const pattern = /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)['"]?\s*\)?\s*;/g;
  let match = pattern.exec(css);
  while (match) {
    targets.push(match[1]);
    match = pattern.exec(css);
  }
  return targets;
};

const relationGridCss = path.resolve(containersDir, 'AdminShell/RelationGrid/RelationGrid.css');

test('the style index imports RelationGrid.css after the tokens and the bridge', () => {
  const targets = importTargets();
  const index = targets.findIndex((target) => /RelationGrid\/RelationGrid\.css$/.test(target));
  expect(index).toBeGreaterThan(1);
  expect(path.resolve(shellDir, targets[index])).toBe(relationGridCss);
  expect(fs.existsSync(relationGridCss)).toBe(true);
});

test('RelationGrid.css reads tokens and holds no literal colour', () => {
  const css = stripComments(fs.readFileSync(relationGridCss, 'utf8'));
  expect(css).toMatch(/var\(\s*--ss-/);
  expect(declarations(css).filter(({ value }) => isLiteralColour(value))).toEqual([]);
});

test('every CSS file in RelationGrid is imported by the style index and holds no literal colour', () => {
  const files = findCssFiles(path.resolve(containersDir, 'AdminShell/RelationGrid'));
  expect(files.length).toBeGreaterThan(0);
  const resolved = importTargets().map((target) => path.resolve(shellDir, target));
  files.forEach((file) => {
    expect(resolved).toContain(file);
    expect(declarations(fs.readFileSync(file, 'utf8')).filter(({ value }) => isLiteralColour(value))).toEqual([]);
  });
});
