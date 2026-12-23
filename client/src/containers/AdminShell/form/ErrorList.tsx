import { forwardRef } from 'react';
import type { ErrorItem } from '../../../contract/types';

export type ErrorListProps = { errors: ErrorItem[] };

/** The ref is the alert element, which takes focus (without entering the Tab order) after a failed save */
export const ErrorList = forwardRef<HTMLDivElement, ErrorListProps>(({ errors }, ref) => {
  if (errors.length === 0) {
    return null;
  }
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="alert alert-danger">
      <ul>
        {errors.map((error, index) => (
          <li key={error.id ?? index}>{error.value ?? ''}</li>
        ))}
      </ul>
    </div>
  );
});
ErrorList.displayName = 'ErrorList';

export default ErrorList;
