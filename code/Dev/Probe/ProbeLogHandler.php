<?php

namespace SilverStripe\Admin\Dev\Probe;

use Monolog\Handler\AbstractProcessingHandler;
use Monolog\Level;
use Monolog\LogRecord;
use Throwable;

/**
 * Dev-only: writes each PSR-3 record at warning or above to the probe log.
 */
class ProbeLogHandler extends AbstractProcessingHandler
{
    public function __construct()
    {
        parent::__construct(Level::Warning);
    }

    protected function write(LogRecord $record): void
    {
        $fields = ['message' => $record->message, 'channel' => $record->channel];
        $exception = $record->context['exception'] ?? null;
        if ($exception instanceof Throwable) {
            $fields['exception'] = Probe::describeException($exception);
        }
        Probe::write('log', strtolower($record->level->name), $fields);
    }
}
