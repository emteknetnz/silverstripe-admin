import { ServerHtml } from '../components/ServerHtml/ServerHtml';
import type { Html } from '../contract/types';
import type { FieldProps } from './types';

const isHtml = (value: unknown): value is Html =>
  typeof value === 'object' && value !== null && 'html' in value && typeof value.html === 'string';

const LiteralField = ({ value }: FieldProps) =>
  isHtml(value) ? <ServerHtml html={value.html} /> : null;

export default LiteralField;
