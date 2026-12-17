import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import { ComponentBoundary } from '../ComponentBoundary';

afterEach(cleanup);

const BEFORE = 'Neighbour before';
const AFTER = 'Neighbour after';
const FALLBACK = 'Fallback shown';
const CHILD = 'Child shown';

const Thrower = (): never => {
    throw new Error('render boom');
};

test('ComponentBoundary renders the fallback, logs the PHP class and URL, and keeps its neighbours', () => {
    expectConsole(
        'error',
        /swatch\.js[\s\S]*SwatchField|SwatchField[\s\S]*swatch\.js/,
    );
    expectConsole('error', /The above error occurred/);
    render(
        <>
            <p>{BEFORE}</p>
            <ComponentBoundary
                fallback={<p>{FALLBACK}</p>}
                url="/_resources/app/client/dist/swatch.js"
                phpClass="App\Forms\SwatchField"
            >
                <Thrower />
            </ComponentBoundary>
            <p>{AFTER}</p>
        </>,
    );
    expect(screen.getByText('Fallback shown')).toBeTruthy();
    expect(screen.getByText('Neighbour before')).toBeTruthy();
    expect(screen.getByText('Neighbour after')).toBeTruthy();
});

test('ComponentBoundary renders its children when nothing throws', () => {
    render(
        <ComponentBoundary
            fallback={<p>{FALLBACK}</p>}
            url="/_resources/app/client/dist/fine.js"
        >
            <p>{CHILD}</p>
        </ComponentBoundary>,
    );
    expect(screen.getByText('Child shown')).toBeTruthy();
    expect(screen.queryByText('Fallback shown')).toBeNull();
});

test('ComponentBoundary logs the URL when there is no PHP class', () => {
    expectConsole('error', 'plain.js');
    expectConsole('error', /The above error occurred/);
    render(
        <ComponentBoundary
            fallback={<p>{FALLBACK}</p>}
            url="/_resources/app/client/dist/plain.js"
        >
            <Thrower />
        </ComponentBoundary>,
    );
    expect(screen.getByText('Fallback shown')).toBeTruthy();
});
