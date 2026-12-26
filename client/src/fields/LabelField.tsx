import { PlainOrHtml } from '../components/ServerHtml/ServerHtml';
import type { FieldProps } from './types';

// A label for no control: it names no input of its own, so it has no `for`
const LabelField = ({ id, title }: FieldProps) => (
  // eslint-disable-next-line jsx-a11y/label-has-associated-control -- a label field labels nothing
  <label id={id}>
    <PlainOrHtml text={title} />
  </label>
);

export default LabelField;
