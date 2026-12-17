import { useId, useState, type FormEvent } from 'react';
import { ApiError, callApi, getApiUrl } from '../../lib/api/api';
import { logError } from '../../lib/probe';
import { _t } from '../../lib/i18n';

type SudoPromptProps = { onConfirmed: () => void };

export const SudoPrompt = ({ onConfirmed }: SudoPromptProps) => {
    const fieldId = useId();
    const label = _t('Admin.SUDO_PASSWORD', 'Password');
    const messageId = `${fieldId}-message`;
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [isSending, setIsSending] = useState(false);

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setIsSending(true);
        setMessage('');
        try {
            await callApi('POST', `${getApiUrl()}/framework/sudo-mode`, {
                password,
            });
            onConfirmed();
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) {
                setMessage(error.message);
            } else {
                logError('The sudo mode request failed', error);
                setMessage(
                    _t(
                        'Admin.SUDO_FAILED',
                        'Sudo mode could not be confirmed. Try again.',
                    ),
                );
            }
        } finally {
            setIsSending(false);
        }
    };

    return (
        <form
            className="sudo-prompt"
            onSubmit={(event) => void handleSubmit(event)}
        >
            <div className="form-group">
                <label htmlFor={fieldId}>
                    {label}
                    <input
                        id={fieldId}
                        type="password"
                        aria-label={label}
                        className="form-control"
                        value={password}
                        autoComplete="current-password"
                        aria-invalid={message ? true : undefined}
                        aria-describedby={message ? messageId : undefined}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </label>
                {message && (
                    <div id={messageId} className="invalid-feedback d-block">
                        {message}
                    </div>
                )}
            </div>
            <button
                type="submit"
                className="btn btn-primary"
                disabled={isSending}
            >
                {_t('Admin.SUDO_CONFIRM', 'Confirm')}
            </button>
        </form>
    );
};
