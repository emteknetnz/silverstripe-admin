import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const CheckboxField = (props) => createElement(injector("CheckboxField"), props);
export {
  CheckboxField as default
};
