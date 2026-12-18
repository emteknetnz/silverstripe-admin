import type { ErrorItem } from '../../../contract/types';

export type ErrorListProps = { errors: ErrorItem[] };

export const ErrorList = ({ errors }: ErrorListProps) => {
  if (errors.length === 0) {
    return null;
  }
  return (
    <div role="alert" className="alert alert-danger">
      <ul>
        {errors.map((error) => (
          <li key={error.id}>{error.value ?? ''}</li>
        ))}
      </ul>
    </div>
  );
};

export default ErrorList;
