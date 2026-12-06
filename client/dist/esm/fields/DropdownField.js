import { createElement } from "react";
import { injector } from "@silverstripe/admin";
const DropdownField = (props) => createElement(injector("SingleSelectField"), props);
export {
  DropdownField as default
};
