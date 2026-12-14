<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Dev\Probe\ProbeLogAssertions;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\FunctionalTest;

abstract class ApiTestCase extends FunctionalTest
{
    use ContractAssertions;
    use ProbeLogAssertions;

    protected function assertStatus(int $expected, HTTPResponse $response, string $message = ''): void
    {
        $actual = $response->getStatusCode();
        if ($actual === $expected) {
            $this->addToAssertionCount(1);
            return;
        }
        $id = $response->getHeader('X-Request-Id');
        $summary = 'none';
        $details = [];
        foreach (Probe::collected() as $line) {
            if ($id === null || ($line['rid'] ?? null) !== $id) {
                continue;
            }
            if ($line['type'] === 'request') {
                $summary = json_encode($line, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            } elseif (in_array($line['type'], ['exception', 'log'], true)) {
                $details[] = json_encode($line, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            }
        }
        $lines = $message === '' ? [] : [$message];
        $lines[] = "Expected status $expected, got $actual";
        $lines[] = 'Request ID: ' . ($id ?? 'none');
        $lines[] = 'Body: ' . mb_substr((string) $response->getBody(), 0, 2000);
        $lines[] = 'Probe summary: ' . $summary;
        $this->fail(implode("\n", array_merge($lines, $details)));
    }

    protected function apiRequest(
        string $method,
        string $url,
        string $schema,
        array|object|null $body = null,
        array $headers = [],
        ?string $fixture = null
    ): HTTPResponse {
        $headers = array_merge(['Content-Type' => 'application/json', 'Accept' => 'application/json'], $headers);
        $json = $body === null ? null : json_encode($body);
        $response = $this->mainSession->sendRequest($method, $url, [], $headers, null, $json);
        if ($response->getStatusCode() === 204) {
            return $response;
        }
        $responseBody = (string) $response->getBody();
        json_decode($responseBody);
        $this->assertSame(JSON_ERROR_NONE, json_last_error(), "The response body of $method $url is not JSON");
        $this->assertMatchesContract($responseBody, $schema);
        if ($fixture !== null) {
            $this->recordContractFixture($responseBody, $schema, $fixture);
        }
        return $response;
    }

    protected function apiGet(string $url, string $schema): HTTPResponse
    {
        return $this->apiRequest('GET', $url, $schema);
    }

    protected function apiPost(string $url, string $schema, array|object|null $body = null): HTTPResponse
    {
        return $this->apiRequest('POST', $url, $schema, $body);
    }

    protected function apiPatch(string $url, string $schema, array|object|null $body = null): HTTPResponse
    {
        return $this->apiRequest('PATCH', $url, $schema, $body);
    }

    protected function apiPut(string $url, string $schema, array|object|null $body = null): HTTPResponse
    {
        return $this->apiRequest('PUT', $url, $schema, $body);
    }

    protected function apiDelete(string $url, string $schema): HTTPResponse
    {
        return $this->apiRequest('DELETE', $url, $schema);
    }
}
