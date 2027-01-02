import { createElement, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { FormField } from '../../../contract/types';
import { useField } from '../../../lib/form/hooks';
import { LoadedFile } from '../../../lib/modules/LoadedFile';
import { ComponentBoundary } from '../ComponentBoundary';
import { collectLeaves, isStructural } from './recordValues';
import { Fields, toText, type RenderProps } from './SchemaForm';

type CompositeProps = RenderProps & { field: FormField };

export const Composite = ({ field, ...rest }: CompositeProps) => {
  const { legend: dataLegend } = field.data;
  const legend = (typeof dataLegend === 'string' ? dataLegend : '') || toText(field.title);
  const children = <Fields fields={field.children ?? []} {...rest} />;
  return legend ? (
    <fieldset className="composite-field">
      <legend className="composite-field__legend">{legend}</legend>
      {children}
    </fieldset>
  ) : (
    <div className="composite-field">{children}</div>
  );
};

export const FieldGroup = ({ field, ...rest }: CompositeProps) => {
  const title = toText(field.title);
  return (
    <fieldset className="composite-field field-group">
      {title ? <legend className="composite-field__legend">{title}</legend> : null}
      <div className="field-group__row">
        <Fields fields={field.children ?? []} {...rest} />
      </div>
    </fieldset>
  );
};

/** A container whose file decides what stands around its fields, which show alone without it */
export const FileComposite = ({ field, ...rest }: CompositeProps) => {
  const children = <Fields fields={field.children ?? []} {...rest} />;
  const entry = rest.states.find((state) => state.id === field.id);
  const url = field.componentFile ?? '';
  return (
    <ComponentBoundary url={url} phpClass={field.fieldClass} fallback={children}>
      <Suspense fallback={children}>
        <LoadedFile
          url={url}
          importer={rest.importer}
          fileProps={{ ...field, data: { ...field.data, ...entry?.data }, children }}
        />
      </Suspense>
    </ComponentBoundary>
  );
};

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

const Heading = ({ level, children }: { level: unknown; children: ReactNode }) =>
  createElement(
    typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= 6
      ? (HEADINGS[level - 1] ?? 'h3')
      : 'h3',
    { className: 'toggle-composite__heading' },
    children,
  );

// The form library keeps a field's error with the field, so each field of a toggle is asked for its own
const ErrorSensor = ({ name, onError }: { name: string; onError: () => void }) => {
  const { error } = useField(name);
  useEffect(() => {
    if (error) {
      onError();
    }
  }, [error, onError]);
  return null;
};

export const ToggleComposite = ({ field, ...rest }: CompositeProps) => {
  const [isOpen, setIsOpen] = useState(field.data.startClosed === false);
  const open = useCallback(() => setIsOpen(true), []);
  const names = collectLeaves(field.children ?? [])
    .filter((leaf) => !isStructural(leaf))
    .map((leaf) => leaf.name);
  const panelId = `${field.id}-panel`;
  return (
    <div className="composite-field toggle-composite">
      {names.map((name) => (
        <ErrorSensor key={name} name={name} onError={open} />
      ))}
      <Heading level={field.data.headingLevel}>
        <button
          type="button"
          className="toggle-composite__button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span className="toggle-composite__marker" aria-hidden="true" />
          {toText(field.title) ?? field.name}
        </button>
      </Heading>
      <div id={panelId} hidden={!isOpen}>
        <Fields fields={field.children ?? []} {...rest} />
      </div>
    </div>
  );
};

type SelectionItem = { value: string; title: string };

const toItems = (items: unknown): SelectionItem[] =>
  Array.isArray(items)
    ? items.flatMap((item: unknown) => {
        if (typeof item !== 'object' || item === null || !('value' in item)) {
          return [];
        }
        const { value } = item;
        const title = 'title' in item ? item.title : undefined;
        return typeof value === 'string' || typeof value === 'number'
          ? [{ value: String(value), title: typeof title === 'string' ? title : String(value) }]
          : [];
      })
    : [];

export const SelectionGroup = ({ field, ...rest }: CompositeProps) => {
  const { value, onChange } = useField(field.name);
  const title = toText(field.title);
  const children = field.children ?? [];
  return (
    <fieldset className="composite-field selection-group">
      {title ? <legend className="composite-field__legend">{title}</legend> : null}
      {toItems(field.data.items).map((item, index) => {
        const isSelected = value === item.value;
        return (
          <div key={item.value} className="selection-group__item">
            <label className="selection-group__option" htmlFor={`${field.id}_${item.value}`}>
              <input
                type="radio"
                id={`${field.id}_${item.value}`}
                aria-labelledby={`${field.id}_${item.value}_title`}
                name={field.id}
                value={item.value}
                checked={isSelected}
                disabled={field.readOnly || field.disabled}
                onChange={() => onChange(item.value)}
              />
              <span id={`${field.id}_${item.value}_title`}>{item.title}</span>
            </label>
            <div hidden={!isSelected}>
              <Fields fields={children[index]?.children ?? []} {...rest} />
            </div>
          </div>
        );
      })}
    </fieldset>
  );
};
