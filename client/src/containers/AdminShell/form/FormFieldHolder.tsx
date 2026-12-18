import type { ReactNode } from 'react';
import './FormFieldHolder.css';

export type FormFieldHolderProps = {
  id: string;
  title: string | null;
  description: string | null;
  message: string | null;
  children: ReactNode;
};

export const FormFieldHolder = ({
  id,
  title,
  description,
  message,
  children,
}: FormFieldHolderProps) => {
  const descriptionId = `${id}-description`;
  const messageId = `${id}-message`;
  const describedBy = [description ? descriptionId : null, message ? messageId : null]
    .filter((item) => item !== null)
    .join(' ');
  return (
    <div className="form-field-holder" role="group" aria-describedby={describedBy || undefined}>
      {title ? (
        <label className="form-field-holder__label" htmlFor={id}>
          {title}
        </label>
      ) : null}
      {children}
      {description ? (
        <p className="form-field-holder__description" id={descriptionId}>
          {description}
        </p>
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
