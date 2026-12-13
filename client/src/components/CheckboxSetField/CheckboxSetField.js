import React from 'react';
import OptionField from 'components/OptionsetField/OptionField';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import PropTypes from 'prop-types';

// a group of check boxes
const CheckboxSet = (_props) => {
  const defaultProps = {
    className: '',
    extraClass: '',
    value: [],
  };
  const props = {
    ...defaultProps,
    ..._props,
  };

  /**
   * Generates a unique key for an item
   *
   * @param {object} item
   * @param {int} index
   * @returns {string} key
   */
  const getItemKey = (item, index) =>
    `${props.id}-${item.value || `empty${index}`}`;

  /**
   * Gets the array of values possible, converts to array if it is not.
   *
   * @returns {Array} values
   */
  const getValues = () => {
    let values = props.value;

    if (!Array.isArray(values)) {
      if (typeof values === 'string') {
        values = values.length ? [values] : [];
      }
      if (typeof values === 'number') {
        values = [values];
      }
    }

    if (values) {
      // casting all to string because of numeric strings being casted to numbers
      return values.map((value) => `${value}`);
    }
    return [];
  };

  /**
   * Handler for sorting what the value of the field will be, this flows on from the
   * OptionField (single checkbox) event handler and adding or removing the corresponding value the
   * single checkbox represented to suit the multiple checkbox group.
   *
   * @param {Event} event
   * @param {object} field
   */
  const handleChange = (event, field) => {
    if (typeof props.onChange === 'function') {
      const oldValue = getValues();
      const value = props.source
        .filter((item, index) => {
          if (getItemKey(item, index) === field.id) {
            return field.value === 1;
          }
          return oldValue.indexOf(`${item.value}`) > -1;
        })
        .map((item) => `${item.value}`);

      props.onChange(event, { id: props.id, value });
    }
  };

  /**
   * Fetches properties for an item
   *
   * @param {object} item
   * @param {int} index
   * @returns {object} properties
   */
  const getOptionProps = (item, index) => {
    const values = getValues();
    const key = getItemKey(item, index);

    return {
      key,
      id: key,
      name: props.name,
      className: props.itemClass,
      disabled: item.disabled || props.disabled,
      readOnly: props.readOnly,
      onChange: handleChange,
      value: values.indexOf(`${item.value}`) > -1,
      title: item.title,
      role: 'option',
      type: 'checkbox',
    };
  };
  if (!props.source) {
    return null;
  }
  return (
    <div role="listbox">
      {props.source.map((item, index) => (
        <OptionField {...getOptionProps(item, index)} hideLabels />
      ))}
    </div>
  );
};

CheckboxSet.propTypes = {
  className: PropTypes.string,
  extraClass: PropTypes.string,
  itemClass: PropTypes.string,
  id: PropTypes.string,
  name: PropTypes.string.isRequired,
  source: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      title: PropTypes.any,
      disabled: PropTypes.bool,
    }),
  ),
  onChange: PropTypes.func,
  value: PropTypes.any,
  readOnly: PropTypes.bool,
  disabled: PropTypes.bool,
};

export { CheckboxSet as Component };

const CheckboxSetField = (props) => {
  const FieldHolder = fieldHolder(CheckboxSet);
  return <FieldHolder {...props} />;
};

export default CheckboxSetField;
