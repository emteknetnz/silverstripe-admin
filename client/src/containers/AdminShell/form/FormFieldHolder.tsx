import type { ReactNode } from 'react';
import type { NullableText } from '../../../contract/types';
import { PlainOrHtml } from '../../../components/ServerHtml/ServerHtml';
import './FormFieldHolder.css';

export type FormFieldHolderProps = {
  id: string;
  title: NullableText;
  description: NullableText;
  rightTitle?: NullableText;
  message: string | null;
  /** Called with the IDs of the description and message elements that render, or `undefined`. */
  children: (describedBy: string | undefined) => ReactNode;
};

export const FormFieldHolder = ({
  id,
  title,
  description,
  rightTitle = null,
  message,
  children,
}: FormFieldHolderProps) => {
  const descriptionId = `${id}-description`;
  const messageId = `${id}-message`;
  const describedBy = [description ? descriptionId : null, message ? messageId : null]
    .filter((item) => item !== null)
    .join(' ');
  const describedByIds = describedBy === '' ? undefined : describedBy;
  return (
    <div className="form-field-holder">
      {title ? (
        <label className="form-field-holder__label" htmlFor={id}>
          <PlainOrHtml text={title} />
        </label>
      ) : null}
      {rightTitle ? (
        <span className="form-field-holder__right-title">
          <PlainOrHtml text={rightTitle} />
        </span>
      ) : null}
      {children(describedByIds)}
      {description ? (
        <div className="form-field-holder__description" id={descriptionId}>
          <PlainOrHtml text={description} />
        </div>
      ) : null}
      {message ? (
        <p className="form-field-holder__message" id={messageId}>
          {message}
        </p>
      ) : null}
    </div>
  );
};

export default FormFieldHolder;
