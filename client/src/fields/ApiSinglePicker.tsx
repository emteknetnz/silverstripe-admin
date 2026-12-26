import { ListPicker } from './ListPicker';
import type { FieldProps } from './types';

const ApiSinglePicker = (props: FieldProps) => <ListPicker {...props} multiple={false} />;

export default ApiSinglePicker;
