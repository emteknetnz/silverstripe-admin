/* eslint-disable jsx-a11y/control-has-associated-label -- each input has a label through htmlFor */
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useToasts } from '../containers/ToastsContainer/ToastsContainer';
import { ApiError, callApi, getApiUrl } from '../lib/api/api';
import { getSudoHandler } from '../lib/api/sudo';
import { _t, inject } from '../lib/i18n';
import { isSabotaged } from '../lib/sabotage';
import { logError } from '../lib/probe';
import type { FieldProps } from './types';

type Operation = 'change-password' | 'set-password';
type Strength = { score: number; max: number; passes: boolean };
type FieldErrors = Partial<Record<'current' | 'new', string>>;

const STRENGTH_PAUSE_MS = 400;

const readOperation = (data: FieldProps['data'], key: 'password' | 'helper'): string | null => {
  const entry = data[key];
  if (typeof entry === 'object' && entry !== null && 'operation' in entry) {
    return typeof entry.operation === 'string' ? entry.operation : null;
  }
  return null;
};

const strengthLabel = (score: number): string => {
  const labels = [
    _t('Admin.PASSWORD_VERYWEAK', 'Very weak'),
    _t('Admin.PASSWORD_WEAK', 'Weak'),
    _t('Admin.PASSWORD_MEDIUM', 'Medium'),
    _t('Admin.PASSWORD_STRONG', 'Strong'),
    _t('Admin.PASSWORD_VERYSTRONG', 'Very strong'),
  ];
  return labels[Math.min(Math.max(score, 0), labels.length - 1)];
};

const PasswordField = ({ data, record, onChange }: FieldProps) => {
  const fieldId = useId();
  const { toast } = useToasts();
  const operation: Operation =
    readOperation(data, 'password') === 'change-password' ? 'change-password' : 'set-password';
  const helperOperation = readOperation(data, 'helper') ?? 'password-strength';
  const isChange = operation === 'change-password';

  const revealRef = useRef<HTMLButtonElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const focusTarget = useRef<'inputs' | 'button' | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [current, setCurrent] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requireChange, setRequireChange] = useState(false);
  const [strength, setStrength] = useState<Strength | null>(null);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [isMismatch, setIsMismatch] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [otherError, setOtherError] = useState<string | null>(null);

  useEffect(() => {
    if (focusTarget.current === 'inputs') {
      firstInputRef.current?.focus();
    } else if (focusTarget.current === 'button') {
      revealRef.current?.focus();
    }
    focusTarget.current = null;
  }, [isOpen, isChange]);

  useEffect(() => {
    if (newPassword === '' || record === undefined) {
      return undefined;
    }
    let isStale = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const resource = record.slice(0, record.lastIndexOf('/'));
      callApi<Strength>('POST', `${getApiUrl()}/${resource}:${helperOperation}`, {
        body: { password: newPassword },
        signal: controller.signal,
      })
        .then((answer) => {
          if (!isStale) {
            setStrength(answer);
          }
        })
        .catch((error: unknown) => {
          if (!isStale) {
            logError('The password strength request failed', error);
          }
        });
    }, STRENGTH_PAUSE_MS);
    return () => {
      isStale = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [newPassword, record, helperOperation]);

  const clearInputs = () => {
    setCurrent('');
    setNewPassword('');
    setConfirmPassword('');
    setStrength(null);
  };

  const handleReveal = async () => {
    setRevealError(null);
    try {
      const sudo = await callApi<{ active: boolean }>('GET', `${getApiUrl()}/framework/sudo-mode`);
      if (sudo?.active !== true) {
        const confirmSudo = getSudoHandler();
        if (confirmSudo === null || !(await confirmSudo())) {
          return;
        }
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 0) {
        setRevealError(error.message);
      } else {
        logError('The sudo mode request failed', error);
      }
      return;
    }
    focusTarget.current = 'inputs';
    setIsOpen(true);
  };

  const handleNewChange = (value: string) => {
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    if (isSabotaged('password-enters-form-values')) {
      onChange(value);
    }
    setNewPassword(value);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (record === undefined) {
      return;
    }
    setErrors({});
    setOtherError(null);
    if (newPassword !== confirmPassword) {
      setIsMismatch(true);
      return;
    }
    setIsMismatch(false);
    setIsSending(true);
    const body = isChange ? { current, new: newPassword } : { new: newPassword, requireChange };
    try {
      await callApi('POST', `${getApiUrl()}/${record}:${operation}`, { body });
      clearInputs();
      setRequireChange(false);
      focusTarget.current = 'button';
      setIsOpen(false);
      toast({ text: _t('Admin.PASSWORD_SAVED', 'Password saved') });
    } catch (error) {
      clearInputs();
      if (error instanceof ApiError && error.status === 422) {
        const next: FieldErrors = {};
        for (const item of error.errors) {
          if ((item.field === 'current' || item.field === 'new') && item.value !== undefined) {
            // One line for each message of the field
            const previous = next[item.field];
            next[item.field] = previous ? `${previous}\n${item.value}` : item.value;
          }
        }
        if (Object.keys(next).length > 0) {
          setErrors(next);
          return;
        }
      }
      if (error instanceof ApiError) {
        setOtherError(error.message);
      } else {
        logError('The password request failed', error);
        setOtherError(_t('Admin.PASSWORD_FAILED', 'The password could not be saved. Try again.'));
      }
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) {
    return (
      <>
        <button
          type="button"
          ref={revealRef}
          className="btn btn-outline-secondary"
          onClick={() => void handleReveal()}
        >
          {isChange
            ? _t('Admin.CHANGE_PASSWORD', 'Change password')
            : _t('Admin.SET_PASSWORD', 'Set password')}
        </button>
        {revealError !== null && (
          <div role="alert" className="invalid-feedback d-block">
            {revealError}
          </div>
        )}
      </>
    );
  }

  const currentId = `${fieldId}-current`;
  const newId = `${fieldId}-new`;
  const confirmId = `${fieldId}-confirm`;
  const currentErrorId = `${fieldId}-current-error`;
  const newErrorId = `${fieldId}-new-error`;
  const meterId = `${fieldId}-meter`;
  const tooWeak = strength !== null && !strength.passes;
  const newDescribedBy =
    [errors.new ? newErrorId : null, newPassword !== '' && strength ? meterId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <form className="password-field" onSubmit={(event) => void handleSubmit(event)}>
      {isChange && (
        <div className="form-group">
          <label htmlFor={currentId}>{_t('Admin.CURRENT_PASSWORD', 'Current password')}</label>
          <input
            ref={firstInputRef}
            id={currentId}
            type="password"
            className="form-control"
            autoComplete="current-password"
            value={current}
            aria-invalid={errors.current !== undefined}
            aria-describedby={errors.current ? currentErrorId : undefined}
            onChange={(event) => setCurrent(event.target.value)}
          />
          {errors.current && (
            <div id={currentErrorId} className="invalid-feedback d-block">
              {errors.current}
            </div>
          )}
        </div>
      )}
      <div className="form-group">
        <label htmlFor={newId}>{_t('Admin.NEW_PASSWORD', 'New password')}</label>
        <input
          ref={isChange ? undefined : firstInputRef}
          id={newId}
          type="password"
          className="form-control"
          autoComplete="new-password"
          value={newPassword}
          aria-invalid={errors.new !== undefined}
          aria-describedby={newDescribedBy}
          onChange={(event) => handleNewChange(event.target.value)}
        />
        {errors.new && (
          <div id={newErrorId} className="invalid-feedback d-block">
            {errors.new}
          </div>
        )}
        {newPassword !== '' && strength && (
          <div id={meterId} className="password-field__strength">
            <meter
              min={0}
              max={strength.max}
              value={strength.score}
              aria-labelledby={`${meterId}-label`}
            />
            <span id={`${meterId}-label`}>
              {inject(_t('Admin.PASSWORD_STRENGTH', 'Password strength: {strengthLabel}'), {
                strengthLabel: strengthLabel(strength.score),
              })}
            </span>
            {tooWeak && (
              <div>
                {_t(
                  'Admin.PASSWORD_TOO_WEAK',
                  'The password strength is too low. Please use a stronger password.',
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="form-group">
        <label htmlFor={confirmId}>
          {_t('Admin.CONFIRM_NEW_PASSWORD', 'Confirm new password')}
        </label>
        <input
          id={confirmId}
          type="password"
          className="form-control"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </div>
      {!isChange && (
        <div className="form-check">
          <input
            id={`${fieldId}-require-change`}
            type="checkbox"
            className="form-check-input"
            checked={requireChange}
            onChange={(event) => setRequireChange(event.target.checked)}
          />
          <label className="form-check-label" htmlFor={`${fieldId}-require-change`}>
            {_t('Admin.REQUIRE_PASSWORD_CHANGE', 'Require a password change at next login')}
          </label>
        </div>
      )}
      {isMismatch && (
        <div role="alert" className="invalid-feedback d-block">
          {_t('Admin.PASSWORDS_DONT_MATCH', "Passwords don't match")}
        </div>
      )}
      {otherError !== null && (
        <div role="alert" className="invalid-feedback d-block">
          {otherError}
        </div>
      )}
      <button type="submit" className="btn btn-primary" disabled={isSending}>
        {_t('Admin.SAVE_PASSWORD', 'Save password')}
      </button>
    </form>
  );
};

export default PasswordField;
