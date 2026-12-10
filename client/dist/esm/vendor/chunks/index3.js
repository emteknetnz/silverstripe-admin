import { g as getDefaultExportFromCjs } from "./_commonjsHelpers.js";
import { r as requireReactDom19 } from "./index2.js";
function _mergeNamespaces(n, m) {
  for (var i = 0; i < m.length; i++) {
    const e = m[i];
    if (typeof e !== "string" && !Array.isArray(e)) {
      for (const k in e) {
        if (k !== "default" && !(k in n)) {
          const d = Object.getOwnPropertyDescriptor(e, k);
          if (d) {
            Object.defineProperty(n, k, d.get ? d : {
              enumerable: true,
              get: () => e[k]
            });
          }
        }
      }
    }
  }
  return Object.freeze(Object.defineProperty(n, Symbol.toStringTag, { value: "Module" }));
}
var reactDom19Exports = requireReactDom19();
const Source = /* @__PURE__ */ getDefaultExportFromCjs(reactDom19Exports);
const ReactDOM = /* @__PURE__ */ _mergeNamespaces({
  __proto__: null,
  default: Source
}, [reactDom19Exports]);
export {
  ReactDOM as R,
  Source as S
};
