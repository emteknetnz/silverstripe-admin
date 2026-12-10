import { createElement } from "react";
const RecordStatus = ({ record }) => {
  if (!record) {
    return null;
  }
  const { status, className } = record.meta;
  return createElement("span", { className: "badge badge-secondary record-status" }, status || className.split("\\").pop());
};
export {
  RecordStatus as default
};
