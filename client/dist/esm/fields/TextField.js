import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const TextField = (props) => createElement(injector("TextField"), props);
export {
  TextField as default
};
