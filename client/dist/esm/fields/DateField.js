import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const DateField = (props) => createElement(injector("DateField"), props);
export {
  DateField as default
};
