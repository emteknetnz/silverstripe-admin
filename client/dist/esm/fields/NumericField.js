import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const NumericField = (props) => createElement(injector("NumberField"), props);
export {
  NumericField as default
};
