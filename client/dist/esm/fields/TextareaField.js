import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const TextareaField = (props) => {
  var _a;
  return createElement(
    injector("TextField"),
    { ...props, data: { ...props.data, rows: ((_a = props.data) == null ? void 0 : _a.rows) || 3 } }
  );
};
export {
  TextareaField as default
};
