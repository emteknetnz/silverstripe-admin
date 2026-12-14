<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\AssertionFailedError;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;

class AssertStatusTest extends ApiTestCase
{
    protected $usesDatabase = false;

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', ['assert-status-test' => AssertStatusTestController::class]);
    }

    private function catchStatusFailure(int $expected, HTTPResponse $response, string $message = ''): string
    {
        try {
            $this->assertStatus($expected, $response, $message);
        } catch (AssertionFailedError $error) {
            return $error->getMessage();
        }
        $this->fail('Expected assertStatus() to throw');
    }

    private function messageLines(string $message): array
    {
        return explode("\n", $message);
    }

    private function linesStartingWith(string $message, string $prefix): array
    {
        return array_values(array_filter(
            $this->messageLines($message),
            fn (string $line) => str_starts_with($line, $prefix)
        ));
    }

    private function decodedLinesOfType(string $message, string $type): array
    {
        $decoded = array_map(fn (string $line) => json_decode($line, true), $this->messageLines($message));
        return array_values(array_filter(
            $decoded,
            fn ($line) => is_array($line) && ($line['type'] ?? null) === $type
        ));
    }

    public function testMatchingStatusPasses(): void
    {
        $response = $this->get('assert-status-test/ok');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStatus(200, $response);
    }

    public function testMismatchNamesStatusesRequestIdBodyAndSummary(): void
    {
        $response = $this->get('assert-status-test/ok');
        $id = $response->getHeader('X-Request-Id');
        $message = $this->catchStatusFailure(404, $response);
        $lines = $this->messageLines($message);
        $this->assertContains('Expected status 404, got 200', $lines);
        $this->assertContains('Request ID: ' . $id, $lines);
        $this->assertContains('Body: assert status ok body', $lines);
        $summaryLines = $this->linesStartingWith($message, 'Probe summary: ');
        $this->assertCount(1, $summaryLines);
        $summary = json_decode(substr($summaryLines[0], strlen('Probe summary: ')), true);
        $this->assertIsArray($summary);
        $this->assertSame('request', $summary['type']);
        $this->assertSame($id, $summary['rid']);
        $this->assertSame(200, $summary['status']);
        $this->assertSame('/assert-status-test/ok', $summary['route']);
    }

    public function testCustomMessageIsPartOfFailure(): void
    {
        $response = $this->get('assert-status-test/ok');
        $message = $this->catchStatusFailure(201, $response, 'creating the page');
        $this->assertStringContainsString('creating the page', $message);
        $this->assertStringContainsString('Expected status 201, got 200', $message);
    }

    public function testBodyIsCutAtTwoThousandCharacters(): void
    {
        $response = $this->get('assert-status-test/long');
        $message = $this->catchStatusFailure(204, $response);
        $bodyLines = $this->linesStartingWith($message, 'Body: ');
        $this->assertCount(1, $bodyLines);
        $this->assertStringStartsWith('Body: ' . str_repeat('a', 2000), $bodyLines[0]);
        $this->assertStringNotContainsString(str_repeat('a', 2000) . 'b', $message);
        $this->assertStringNotContainsString(str_repeat('b', 500), $message);
    }

    public function testExceptionLineOfRequestIsListed(): void
    {
        Probe::exception(new RuntimeException('assert status outside request'));
        $response = $this->get('assert-status-test/boom');
        $id = $response->getHeader('X-Request-Id');
        $message = $this->catchStatusFailure(200, $response);
        $this->expectProbeLog('error', '/^RuntimeException: assert status test failure$/');
        $this->expectProbeLog('error', '/^RuntimeException: assert status outside request$/');
        $lines = $this->messageLines($message);
        $this->assertContains('Expected status 200, got 500', $lines);
        $this->assertContains('Body: assert status server error', $lines);
        $exceptionLines = $this->decodedLinesOfType($message, 'exception');
        $this->assertCount(1, $exceptionLines);
        $this->assertSame('RuntimeException', $exceptionLines[0]['class']);
        $this->assertSame('assert status test failure', $exceptionLines[0]['message']);
        $this->assertSame($id, $exceptionLines[0]['rid']);
        $this->assertSame('error', $exceptionLines[0]['level']);
        $this->assertStringNotContainsString('assert status outside request', $message);
    }

    public function testLogLineOfRequestIsListed(): void
    {
        $response = $this->get('assert-status-test/warn');
        $id = $response->getHeader('X-Request-Id');
        $message = $this->catchStatusFailure(200, $response);
        $this->expectProbeLog('warning', '/^assert status test warning$/');
        $this->assertContains('Expected status 200, got 400', $this->messageLines($message));
        $logLines = $this->decodedLinesOfType($message, 'log');
        $this->assertCount(1, $logLines);
        $this->assertSame('warning', $logLines[0]['level']);
        $this->assertSame('assert status test warning', $logLines[0]['message']);
        $this->assertSame($id, $logLines[0]['rid']);
    }

    public function testResponseWithoutRequestIdSaysNone(): void
    {
        $response = HTTPResponse::create('assert status no request', 418);
        $lines = $this->messageLines($this->catchStatusFailure(200, $response));
        $this->assertContains('Expected status 200, got 418', $lines);
        $this->assertContains('Request ID: none', $lines);
        $this->assertContains('Body: assert status no request', $lines);
        $this->assertContains('Probe summary: none', $lines);
    }

    public function testUnexpectedLineFailsThroughTrait(): void
    {
        $this->get('assert-status-test/warn');
        $message = null;
        try {
            $this->assertNoUnexpectedProbeLines();
        } catch (AssertionFailedError $error) {
            $message = $error->getMessage();
        }
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('assert status test warning', $message);
    }
}
