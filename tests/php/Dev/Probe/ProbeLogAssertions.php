<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\After;
use PHPUnit\Framework\Assert;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;

/**
 * Fails a test on a probe line at warning or above that it did not expect.
 * Lines come from Probe::collected(), which ProbeTestState fills for every SapphireTest.
 */
trait ProbeLogAssertions
{
    private array $expectedProbeLines = [];

    protected function expectProbeLog(string $level, string $pattern): void
    {
        $this->expectedProbeLines[] = ['level' => $level, 'pattern' => $pattern];
    }

    protected function assertNoUnexpectedProbeLines(): void
    {
        $expectations = $this->expectedProbeLines;
        $this->expectedProbeLines = [];
        $unexpected = [];
        foreach (Probe::collected() as $line) {
            $level = $line['level'] ?? '';
            if (!in_array($level, ['warning', 'error', 'critical'], true)) {
                continue;
            }
            $text = ($line['type'] ?? '') === 'exception'
                ? ($line['class'] ?? '') . ': ' . ($line['message'] ?? '')
                : (string) ($line['message'] ?? '');
            foreach ($expectations as $expectation) {
                if ($expectation['level'] === $level && preg_match($expectation['pattern'], $text)) {
                    continue 2;
                }
            }
            $unexpected[] = json_encode($line, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }
        $this->addToAssertionCount(1);
        if ($unexpected && !Sabotage::isOn('log-lines')) {
            Assert::fail("Unexpected probe lines:\n" . implode("\n", $unexpected));
        }
    }

    #[After]
    protected function checkProbeLines(): void
    {
        $this->assertNoUnexpectedProbeLines();
    }
}
