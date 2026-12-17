import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { FormField } from '../../contract/types';
import UnsupportedField from '../UnsupportedField';

const field: FormField = {
    name: 'Widgets',
    id: 'Form_Widgets',
    type: 'unsupported',
    schemaType: 'Custom',
    component: 'ApiUnsupportedField',
    holderId: 'Form_Widgets_Holder',
    title: 'Widgets',
    description: null,
    rightTitle: null,
    leftTitle: null,
    source: null,
    extraClass: '',
    readOnly: true,
    disabled: false,
    autoFocus: false,
    attributes: {},
    data: { unsupported: { className: 'App\\Forms\\WidgetField' } },
};

test('UnsupportedField shows its label and value read-only, naming the original class', () => {
    render(<UnsupportedField {...field} value="blue and green" />);
    expect(screen.getByText('Widgets')).toBeTruthy();
    expect(screen.getByText('blue and green')).toBeTruthy();
    expect(screen.getByText(/App\\Forms\\WidgetField/)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
});
