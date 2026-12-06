const { createElement } = window.React;
const Fragment = window.React.Fragment;
const jsx = (type, props, key) => createElement(type, key === void 0 ? props : { ...props, key });
const jsxs = (type, { children, ...rest }, key) => createElement(
  type,
  key === void 0 ? rest : { ...rest, key },
  ...children
);
export {
  Fragment,
  jsx,
  jsxs
};
