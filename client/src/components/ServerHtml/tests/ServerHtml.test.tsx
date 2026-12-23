/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build a CastHtml value from a literal */
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { CastHtml } from '../../../contract/CastHtml';
import { PlainOrHtml, ServerHtml } from '../ServerHtml';

afterEach(cleanup);

test('ServerHtml renders its html as markup', () => {
  const { container } = render(
    <ServerHtml html={'<p><strong>Bold</strong> text</p>' as CastHtml} />,
  );
  expect(screen.getByText('Bold').tagName).toBe('STRONG');
  expect(container.querySelector('p')).not.toBeNull();
  expect(container.textContent).toBe('Bold text');
});

test('PlainOrHtml renders a string as text, with its markup escaped', () => {
  const { container } = render(<PlainOrHtml text="<em>Not</em> markup" />);
  expect(screen.getByText('<em>Not</em> markup')).toBeTruthy();
  expect(container.querySelector('em')).toBeNull();
});

test('PlainOrHtml renders an html value as markup', () => {
  const { container } = render(<PlainOrHtml text={{ html: '<em>Real</em> markup' as CastHtml }} />);
  expect(screen.getByText('Real').tagName).toBe('EM');
  expect(container.textContent).toBe('Real markup');
});

test('PlainOrHtml renders nothing for null', () => {
  const { container } = render(<PlainOrHtml text={null} />);
  expect(container.innerHTML).toBe('');
});
