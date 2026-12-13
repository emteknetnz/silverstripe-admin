<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\FunctionalTest;

abstract class ApiTestCase extends FunctionalTest
{
    use ContractAssertions;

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
