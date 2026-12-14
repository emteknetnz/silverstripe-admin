<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class ContractTestController extends Controller implements TestOnly
{
    public function index(HTTPRequest $request): HTTPResponse
    {
        $response = HTTPResponse::create();
        if ($request->getVar('status') === '204') {
            return $response->setStatusCode(204)->setBody('');
        }
        if ($request->getVar('raw')) {
            return $response->addHeader('Content-Type', 'text/plain')->setBody('not json');
        }
        if ($request->getVar('echo')) {
            $rawBody = (string) $request->getBody();
            $document = ['items' => [[
                'method' => $request->httpMethod(),
                'contentType' => $request->getHeader('Content-Type'),
                'accept' => $request->getHeader('Accept'),
                'body' => $rawBody === '' ? null : json_decode($rawBody, true),
            ]]];
            return $response
                ->addHeader('Content-Type', 'application/json')
                ->setBody(json_encode($document, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        }
        $schema = (string) $request->getVar('schema');
        $sample = (string) $request->getVar('sample');
        $pattern = '/^[A-Za-z0-9.-]+$/';
        $path = __DIR__ . '/../../contract/samples/' . $schema . '/' . $sample . '.json';
        $isValid = preg_match($pattern, $schema) && preg_match($pattern, $sample)
            && !str_contains($schema . $sample, '..');
        if (!$isValid || !is_file($path)) {
            return $response->setStatusCode(404)->addHeader('Content-Type', 'text/plain')->setBody('Not found');
        }
        if ($request->getVar('status')) {
            $response->setStatusCode((int) $request->getVar('status'));
        }
        return $response->addHeader('Content-Type', 'application/json')->setBody(file_get_contents($path));
    }
}
