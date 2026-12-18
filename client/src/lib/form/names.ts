// `~` is the escape character, so the encoding is injective and an opaque schema name survives a library that reads names as paths
const ENCODE: Record<string, string> = { '~': '~~', '.': '~d', '[': '~l', ']': '~r' };
const DECODE: Record<string, string> = { '~': '~', d: '.', l: '[', r: ']' };

export const encodeName = (name: string): string =>
  name.replace(/[~.[\]]/g, (character) => ENCODE[character] ?? character);

export const decodeName = (encoded: string): string =>
  encoded.replace(/~([~dlr])/g, (_match, code: string) => DECODE[code] ?? code);
