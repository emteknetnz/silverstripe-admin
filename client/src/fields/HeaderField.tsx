import { createElement } from 'react';
import { PlainOrHtml } from '../components/ServerHtml/ServerHtml';
import type { FieldProps } from './types';

const LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

const readLevel = (level: unknown) =>
  typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= 6
    ? (LEVELS[level - 1] ?? 'h2')
    : 'h2';

const HeaderField = ({ id, title, data }: FieldProps) =>
  createElement(readLevel(data.headingLevel), { id }, <PlainOrHtml text={title} />);

export default HeaderField;
