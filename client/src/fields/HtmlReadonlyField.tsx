import { ServerHtml } from '../components/ServerHtml/ServerHtml';
import type { Html } from '../contract/types';
import type { FieldProps } from './types';

const isHtml = (value: unknown): value is Html =>
  typeof value === 'object' && value !== null && 'html' in value && typeof value.html === 'string';

const HtmlReadonlyField = ({ id, value }: FieldProps) => {
  if (typeof value === 'string') {
    return <div id={id}>{value}</div>;
  }
  return <div id={id}>{isHtml(value) ? <ServerHtml html={value.html} /> : null}</div>;
};

export default HtmlReadonlyField;
