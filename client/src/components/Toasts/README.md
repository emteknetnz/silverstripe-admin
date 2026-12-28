## Toast notifications

Toast notifications should be used to notify the user that their action has altered the state of the application. They are rendered as temporary messages in the top right corner of the Admin UI. A toast notification may have 1 or 2 _actions_ attached to it.

Push a toast with the `useToasts()` hook from `containers/ToastsContainer/ToastsContainer`.

### Usage guideline

By default, toast notifications are ephemeral. They should occur in response to a user action and communicate short, non-critical messages, such as confirming the success of an operation.

Do not use them to display critical information that requires immediate action from the user, such as validation errors. Consider using form alerts or modal alerts instead.

For notifications with a moderate importance (e.g.: warning and non-critical errors), consider disabling the toast notification timeout by setting the `stay` attribute to `true`.

If you attach actions to a toast notification, those should be shortcuts to a natural next step and an alternative way of performing that task should be available. e.g.: A toast confirming the publication of a page could offer an action to "View live page".

### Creating a toast notification

Call `useToasts()` inside a `ToastsProvider`. It returns `toast()`, `dismiss()` and the current `toasts`.

```js
const { toast } = useToasts();

toast({ text: 'Saved', type: 'success' });
```

`toast()` returns the id of the new toast, which `dismiss(id)` removes. It accepts these options:

- `{string} text` - message to display in the toast.
- `{string} type` - the style of the toast. The default is `notice`.
- `{boolean} stay` - keeps the toast on screen until the user dismisses it. The default is `false`.
- `{Object[]} actions` - one or two buttons on the toast, each with a `name`, a `label` and an `href` or an `onClick`.

## Toast components

**Note:** You shouldn't need to use the `<Toast />` and `<Toasts />` components directly to display Toast notifications. This section is provided for completeness.

### `<Toast />`

Renders a single toast notification.

```jsx
<Toast
    actions={[{ label: 'Click me', onClick: () => {} }]}
    dismissed={false}
    onDismiss={() => {}}
    text="The quick brown fox jumps over the lazy dog"
    type="info"
/>
```

#### Handlers

- `{function} onDismiss` callback for when the toast is dismissed.

#### Properties

- `{Object[]} actions` list of actions to attach to the toast. Action beyond the first two are ignored.
- `{boolean} dismissed` whether the toast has been dismissed. Setting this to `true` triggers a fade out.
- `{string} text` message to display in the toast. Does NOT accept HTML string.
- `{string} type` style to apply to the toast.

### `<Toasts />`

Renders a list of toast notifications.

```jsx
<Toasts
  onDismiss={onDismiss}
  onPause={onPause}
  onResume={onResume}
  toasts={[
    {
      dismissed: false,
      id: 'one',
      text: 'Notice me',
      type: 'notice'
    }
  ]}
/>
/>
```

#### Handlers

- `{function} onDismiss` callback for when a toast is dismissed. The unique identifier of the dismissed toast is passed to the callback.
- `{function} onPause` callback to pause the auto-dismissal of toasts. This gets triggered by the `onMouseEnter` and `onFocus` events.
- `{function} onResume` callback to resume the auto-dismissal of toasts. This gets triggered by the `onMouseLeave` and `onBlur` events

#### Properties

- `{Object[]} toasts` list of toasts to display.
