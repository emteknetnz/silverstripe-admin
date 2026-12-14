<?php

namespace SilverStripe\Admin\Dev\Probe;

use Monolog\Logger;
use Psr\Log\LoggerInterface;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Dev\State\TestState;

/**
 * Dev-only: collects probe lines in memory during each SapphireTest and routes logger records to the probe.
 */
class ProbeTestState implements TestState
{
    public function setUp(SapphireTest $test)
    {
        $logger = Injector::inst()->get(LoggerInterface::class);
        if ($logger instanceof Logger) {
            $logger->pushHandler(new ProbeLogHandler());
        }
        Probe::startCollecting();
    }

    public function tearDown(SapphireTest $test)
    {
        // The collected lines stay readable after the test.
    }

    public function setUpOnce($class)
    {
        // noop
    }

    public function tearDownOnce($class)
    {
        Probe::stopCollecting();
    }
}
