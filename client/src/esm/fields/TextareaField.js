import { createElement } from 'react';
import { injector } from '@silverstripe/admin';

const TextareaField = (props) => createElement(
  injector('TextField'),
  { ...props, data: { ...props.data, rows: props.data?.rows || 3 } }
);

export default TextareaField;
