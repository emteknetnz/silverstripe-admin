<?php

namespace SilverStripe\Admin\Dev\Probe;

use ErrorException;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\Config\Config;
use SilverStripe\Logging\MonologErrorHandler;

/**
 * Dev-only: turns PHP warnings and notices into exceptions and counts deprecations in the probe log.
 */
class ProbeErrorHandler extends MonologErrorHandler
{
    /**
     * Warnings that are logged instead of thrown. Each entry is ['pattern' => regex, 'reason' => string].
     */
    private static array $allowed_warnings = [];

    public function start()
    {
        parent::start();
        set_error_handler([static::class, 'handleError']);
    }

    public static function handleError(int $errno, string $errstr, string $errfile = '', int $errline = 0): bool
    {
        if (!(error_reporting() & $errno)) {
            return false;
        }
        if ($errno === E_DEPRECATED || $errno === E_USER_DEPRECATED) {
            $trace = array_merge([['file' => $errfile, 'line' => $errline]], debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS));
            Probe::write('deprecation', 'notice', ['message' => $errstr, 'frame' => Probe::firstProjectFrame($trace)]);
            return true;
        }
        if (!in_array($errno, [E_WARNING, E_NOTICE, E_USER_WARNING, E_USER_NOTICE], true)) {
            return false;
        }
        foreach (Config::inst()->get(ProbeErrorHandler::class, 'allowed_warnings') ?? [] as $allowed) {
            if (preg_match($allowed['pattern'], $errstr)) {
                Probe::write('log', 'warning', ['message' => $errstr, 'channel' => 'probe-error-handler']);
                return true;
            }
        }
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (Sabotage::isOn('warnings')) {
            return true;
        }
        throw new ErrorException($errstr, 0, $errno, $errfile, $errline);
    }
}
