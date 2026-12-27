declare module 'prop-types' {
  type Validator = ((
    props: Record<string, unknown>,
    propName: string,
    ...rest: unknown[]
  ) => unknown) & {
    isRequired: Validator;
  };
  type ShapeMap = Record<string, unknown>;

  export const any: Validator;
  export const array: Validator;
  export const arrayOf: (type: unknown) => Validator;
  export const bool: Validator;
  export const checkPropTypes: (
    typeSpecs: ShapeMap,
    values: ShapeMap,
    location: string,
    componentName: string,
    getStack?: () => string | null,
  ) => void;
  export const element: Validator;
  export const elementType: Validator;
  export const exact: (shape: ShapeMap) => Validator;
  export const func: Validator;
  export const instanceOf: (expected: unknown) => Validator;
  export const node: Validator;
  export const number: Validator;
  export const object: Validator;
  export const objectOf: (type: unknown) => Validator;
  export const oneOf: (values: readonly unknown[]) => Validator;
  export const oneOfType: (types: unknown[]) => Validator;
  export const resetWarningCache: () => void;
  export const shape: (shape: ShapeMap) => Validator;
  export const string: Validator;
  export const symbol: Validator;

  const PropTypes: {
    any: typeof any;
    array: typeof array;
    arrayOf: typeof arrayOf;
    bool: typeof bool;
    checkPropTypes: typeof checkPropTypes;
    element: typeof element;
    elementType: typeof elementType;
    exact: typeof exact;
    func: typeof func;
    instanceOf: typeof instanceOf;
    node: typeof node;
    number: typeof number;
    object: typeof object;
    objectOf: typeof objectOf;
    oneOf: typeof oneOf;
    oneOfType: typeof oneOfType;
    resetWarningCache: typeof resetWarningCache;
    shape: typeof shape;
    string: typeof string;
    symbol: typeof symbol;
  };
  export default PropTypes;
}
