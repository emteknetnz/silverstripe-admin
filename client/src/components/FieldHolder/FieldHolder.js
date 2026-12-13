import React from 'react';
import { FormGroup, InputGroup, InputGroupText, Label } from 'reactstrap';
import castStringToElement from 'lib/castStringToElement';
import classnames from 'classnames';
import PropTypes from 'prop-types';
import Tip, { tipShape, TIP_TYPES } from 'components/Tip/Tip';

function fieldHolder(Field) {
  const FieldHolder = (_props) => {
    const defaultProps = {
      className: '',
      extraClass: '',
      leftTitle: null,
      rightTitle: null,
      title: '',
      description: null,
      hideLabels: false,
      noHolder: false,
      message: null,
      data: {},
    };
    const props = {
      ...defaultProps,
      ..._props,
    };

    /**
     * Gets the message from props or validation meta
     *
     * For object see castStringToElement
     *
     * @return {object|string|null}
     */
    const getMessage = () => {
      let message = null;
      if (props.message && props.message.value) {
        message = props.message;
      }

      // If we have both meta and message, prefer meta only if form is dirty
      const meta = props.meta;
      if (meta && meta.error && meta.touched && (!message || meta.dirty)) {
        message = meta.error;
      }

      return message;
    };

    /**
     * Generates the properties for the field holder
     *
     * @returns {object}
     */
    const getHolderProps = () => ({
      // The extraClass property is defined on both the holder and element
      // for legacy reasons (same behaviour as PHP rendering)
      className: classnames({
        field: true,
        [props.extraClass]: true,
        readonly: props.readOnly,
        'form-group': true,
      }),
      id: props.holderId,
    });

    /**
     * Build a FormAlert
     *
     * @returns {object}
     */
    const renderMessage = () => {
      const message = getMessage();
      if (!message) {
        return null;
      }

      const classNames = classnames([
        'form__field-message',
        `form__field-message--${message.type}`,
      ]);
      const body = castStringToElement('div', message.value);
      return <div className={classNames}>{body}</div>;
    };

    /**
     * Build title label
     *
     * @returns {object}
     */
    const renderLeftTitle = () => {
      const labelText = props.leftTitle ? props.leftTitle : props.title;

      if (!labelText || props.hideLabels) {
        return null;
      }

      return castStringToElement(Label, labelText, {
        className: 'form__field-label',
        for: props.id,
      });
    };

    /**
     * Build title label
     *
     * @returns {object}
     */
    const renderRightTitle = () => {
      if (!props.rightTitle || props.hideLabels) {
        return null;
      }

      return castStringToElement(Label, props.rightTitle, {
        className: 'form__field-label',
        for: props.id,
      });
    };

    /**
     * Render the actual field, or input group wrapper with prefix and suffix
     *
     * @return {object}
     */
    const renderField = () => {
      const hasMessage = Boolean(getMessage());
      const fieldProps = {
        ...props,
        extraClass: classnames(props.extraClass, { 'is-invalid': hasMessage }),
      };

      const field = <Field {...fieldProps} />;
      let prefix = props.data && props.data.prefix ? props.data.prefix : '';
      let suffix = props.data && props.data.suffix ? props.data.suffix : '';
      if (!prefix && !suffix) {
        return field;
      }
      if (prefix !== '' && typeof prefix === 'string') {
        prefix = <InputGroupText>{prefix}</InputGroupText>;
      }
      if (suffix !== '' && typeof suffix === 'string') {
        suffix = <InputGroupText>{suffix}</InputGroupText>;
      }
      return (
        <InputGroup>
          {prefix}
          {field}
          {suffix}
        </InputGroup>
      );
    };

    /**
     * @returns {JSX.Element}
     */
    const renderTitleTip = () => {
      if (!props.id || !props.titleTip || !props.titleTip.content) {
        return null;
      }
      return (
        <Tip
          id={`FieldHolder-${props.id}-titleTip`}
          content={props.titleTip.content}
          fieldTitle={props.title}
          type={TIP_TYPES.TITLE}
          icon="menu-help"
        />
      );
    };

    /**
     * Build description
     *
     * @returns {JSX.Element}
     */
    const renderDescription = () => {
      if (props.description === null) {
        return null;
      }

      return castStringToElement('div', props.description, {
        className: 'form__field-description',
      });
    };

    if (props.noHolder) {
      return renderField();
    }
    return (
      <FormGroup {...getHolderProps()}>
        {renderLeftTitle()}
        {renderTitleTip()}
        <div className="form__field-holder">
          {renderField()}
          {renderMessage()}
          {renderDescription()}
        </div>
        {renderRightTitle()}
      </FormGroup>
    );
  };

  FieldHolder.propTypes = {
    leftTitle: PropTypes.any,
    rightTitle: PropTypes.any,
    title: PropTypes.any,
    extraClass: PropTypes.string,
    holderId: PropTypes.string,
    id: PropTypes.string,
    name: PropTypes.string,
    description: PropTypes.any,
    hideLabels: PropTypes.bool,
    message: PropTypes.shape({
      extraClass: PropTypes.string,
      value: PropTypes.any,
      type: PropTypes.string,
    }),
    data: PropTypes.oneOfType([
      PropTypes.array,
      PropTypes.shape({
        prefix: PropTypes.string,
        suffix: PropTypes.string,
      }),
    ]),
    titleTip: PropTypes.shape(tipShape),
  };

  return FieldHolder;
}

export default fieldHolder;
