import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import FileStatusIcon from '../FileStatusIcon';

const restrictedLabel = 'Restricted access';
const formLabel = 'Form submission';
const formUnrestrictedLabel = 'Form submission, unrestricted access';
const found = <T,>(value: T | null): T => {
    if (value === null) {
        throw new Error('Expected the element to exist');
    }
    return value;
};

const keyPrefix = 'SilverStripe\\Admin\\FileStatusIcon.';

const stubStrings = () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    return stub;
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders nothing with no status flag', () => {
    const first = render(
        <FileStatusIcon
            hasRestrictedAccess={false}
            isTrackedFormUpload={false}
        />,
    );
    expect(first.container.innerHTML).toBe('');
    first.unmount();
    const second = render(<FileStatusIcon />);
    expect(second.container.innerHTML).toBe('');
});

test('a restricted file shows the lock icon with its label and id', () => {
    render(<FileStatusIcon hasRestrictedAccess fileID={42} />);
    const icon = screen.getByLabelText(restrictedLabel);
    expect(icon.tagName).toBe('SPAN');
    expect(icon.id).toBe('FileStatusIcon-restricted-42');
    for (const name of [
        'icon',
        'file-status-icon__icon',
        'font-icon-user-lock',
    ]) {
        expect(icon.classList.contains(name)).toBe(true);
    }
    expect(icon.getAttribute('data-title')).toBe(restrictedLabel);
    const wrapper = found(icon.parentElement);
    expect(wrapper.tagName).toBe('DIV');
    expect(wrapper.classList.contains('file-status-icon')).toBe(true);
});

test('a tracked form upload shows the address card icon, by access', () => {
    const first = render(
        <FileStatusIcon isTrackedFormUpload hasRestrictedAccess fileID={99} />,
    );
    const restricted = screen.getByLabelText(formLabel);
    expect(restricted.id).toBe('FileStatusIcon-tracked-form-upload-99');
    expect(restricted.classList.contains('font-icon-address-card')).toBe(true);
    expect(
        restricted.classList.contains('font-icon-address-card-warning'),
    ).toBe(false);
    expect(restricted.getAttribute('data-title')).toBe(formLabel);
    first.unmount();
    render(
        <FileStatusIcon
            isTrackedFormUpload
            hasRestrictedAccess={false}
            fileID={5}
        />,
    );
    const unrestricted = screen.getByLabelText(formUnrestrictedLabel);
    expect(unrestricted.id).toBe('FileStatusIcon-tracked-form-upload-5');
    expect(
        unrestricted.classList.contains('font-icon-address-card-warning'),
    ).toBe(true);
});

test.each([
    {
        name: 'no background by default',
        props: {},
        has: ['file-status-icon'],
        hasNot: ['file-status-icon--background'],
    },
    {
        name: 'a background and an extra class',
        props: { extraClassName: 'custom-class', includeBackground: true },
        has: [
            'file-status-icon',
            'custom-class',
            'file-status-icon--background',
        ],
        hasNot: [],
    },
])('the wrapper has $name', ({ props, has, hasNot }) => {
    render(<FileStatusIcon hasRestrictedAccess {...props} />);
    const wrapper = found(screen.getByLabelText(restrictedLabel).parentElement);
    for (const name of has) {
        expect(wrapper.classList.contains(name)).toBe(true);
    }
    for (const name of hasNot) {
        expect(wrapper.classList.contains(name)).toBe(false);
    }
});

test.each([
    { name: 'disabled', disableTooltip: true },
    { name: 'enabled', disableTooltip: false },
])(
    'with the tooltip $name the wrapper holds the icon only',
    ({ disableTooltip }) => {
        render(
            <FileStatusIcon
                hasRestrictedAccess
                fileID={1}
                disableTooltip={disableTooltip}
            />,
        );
        const icon = screen.getByLabelText(restrictedLabel);
        const wrapper = found(icon.parentElement);
        expect(wrapper.children).toHaveLength(1);
        expect(wrapper.children[0]).toBe(icon);
        expect(screen.queryByRole('tooltip')).toBeNull();
    },
);

test('asks _t for each label by its key', () => {
    const stub = stubStrings();
    const cases = [
        { props: { hasRestrictedAccess: true }, key: 'ACCESS_RESTRICTED' },
        {
            props: { isTrackedFormUpload: true, hasRestrictedAccess: true },
            key: 'TRACKED_FORM_UPLOAD_RESTRICTED',
        },
        {
            props: { isTrackedFormUpload: true, hasRestrictedAccess: false },
            key: 'TRACKED_FORM_UPLOAD_UNRESTRICTED',
        },
    ];
    for (const { props, key } of cases) {
        const { unmount } = render(<FileStatusIcon {...props} />);
        expect(screen.getByLabelText(`[${keyPrefix}${key}]`)).toBeTruthy();
        unmount();
    }
    expect(stub).toHaveBeenCalledWith(
        `${keyPrefix}ACCESS_RESTRICTED`,
        restrictedLabel,
    );
    expect(stub).toHaveBeenCalledWith(
        `${keyPrefix}TRACKED_FORM_UPLOAD_RESTRICTED`,
        formLabel,
    );
    expect(stub).toHaveBeenCalledWith(
        `${keyPrefix}TRACKED_FORM_UPLOAD_UNRESTRICTED`,
        formUnrestrictedLabel,
    );
});
