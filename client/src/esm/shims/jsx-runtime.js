const { createElement } = window.React;

export const Fragment = window.React.Fragment;
export const jsx = (type, props, key) => createElement(type, key === undefined ? props : { ...props, key });
// Spread the static children as arguments: createElement() warns about missing keys on a children array in props
export const jsxs = (type, { children, ...rest }, key) => createElement(
  type,
  key === undefined ? rest : { ...rest, key },
  ...children
);
