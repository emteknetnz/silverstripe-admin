<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Core\Environment;
use SilverStripe\Dev\SapphireTest;

class ProbeLogFileTest extends SapphireTest
{
    protected $usesDatabase = false;

    private string $logPath = '';

    protected function setUp(): void
    {
        parent::setUp();
        Probe::startCollecting();
    }

    protected function tearDown(): void
    {
        Probe::stopCollecting();
        if ($this->logPath !== '' && file_exists($this->logPath)) {
            unlink($this->logPath);
        }
        parent::tearDown();
    }

    private function probeFolderSizes(): array
    {
        clearstatcache();
        $sizes = [];
        foreach (glob(BASE_PATH . '/jig/.state/probe/*') ?: [] as $path) {
            $sizes[basename($path)] = filesize($path);
        }
        ksort($sizes);
        return $sizes;
    }

    public function testCollectingWritesEachLineToTheNamedLogFileToo(): void
    {
        $name = 'phpunit-probe-log-' . bin2hex(random_bytes(4));
        $this->logPath = BASE_PATH . '/jig/.state/probe/' . $name . '.jsonl';
        Environment::setEnv('SS_PROBE_LOG', $name);
        $this->assertFileDoesNotExist($this->logPath);
        Probe::write('custom', 'info', ['n' => 1]);
        Probe::write('custom', 'warning', ['n' => 2]);
        $lines = Probe::collected();
        $this->assertCount(2, $lines);
        $this->assertSame(1, $lines[0]['n']);
        $this->assertSame(2, $lines[1]['n']);
        $this->assertFileExists($this->logPath);
        $content = file_get_contents($this->logPath);
        $this->assertStringEndsWith("\n", $content);
        $rows = explode("\n", rtrim($content, "\n"));
        $this->assertCount(2, $rows);
        $this->assertSame($lines[0], json_decode($rows[0], true));
        $this->assertSame($lines[1], json_decode($rows[1], true));
    }

    public static function provideNoLogFileWithoutName(): array
    {
        return [
            'unset' => ['value' => null],
            'empty' => ['value' => ''],
        ];
    }

    #[DataProvider('provideNoLogFileWithoutName')]
    public function testNoLogFileWithoutName(?string $value): void
    {
        Environment::setEnv('SS_PROBE_LOG', $value);
        $before = $this->probeFolderSizes();
        Probe::write('custom', 'info', ['n' => 1]);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame(1, $lines[0]['n']);
        $this->assertSame($before, $this->probeFolderSizes());
    }
}
