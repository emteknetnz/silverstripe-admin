<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;

class JigCheckController extends Controller implements TestOnly
{
    private const WRITABLE_KEYS = ['title', 'content'];

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        $this->setRequest($request);
        $this->pushCurrent();
        try {
            return Versioned::withVersionedMode(function () use ($request) {
                Versioned::set_stage(Versioned::DRAFT);
                return $this->route($request);
            });
        } finally {
            $this->popCurrent();
        }
    }

    private function route(HTTPRequest $request): HTTPResponse
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            return $this->error(401, 'unauthenticated');
        }
        $parts = explode('/', trim((string) $request->remaining(), '/'));
        $method = $request->httpMethod();
        if ($parts === ['records'] && $method === 'GET') {
            return $this->list($member);
        }
        if (count($parts) < 2 || $parts[0] !== 'records') {
            return $this->error(404, 'not_found');
        }
        $record = $this->findRecord($parts[1]);
        if (!$record) {
            return $this->error(404, 'not_found');
        }
        if (count($parts) === 2 && $method === 'GET') {
            return $this->show($record, $member);
        }
        if (count($parts) === 2 && $method === 'PATCH') {
            return $this->patch($record, $member, $request);
        }
        if (count($parts) === 3 && $parts[2] === 'publish' && $method === 'POST') {
            return $this->publish($record, $member);
        }
        return $this->error(404, 'not_found');
    }

    private function list(Member $member): HTTPResponse
    {
        $items = [];
        foreach (Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->sort('ID') as $record) {
            if (Sabotage::isOn('matrix-guard') || $record->canView($member)) {
                $items[] = $this->shape($record);
            }
        }
        return $this->json(['items' => $items]);
    }

    private function show(JigCheckRecord $record, Member $member): HTTPResponse
    {
        if (!Sabotage::isOn('matrix-guard') && !$record->canView($member)) {
            return $this->error(403, 'forbidden');
        }
        return $this->json($this->shape($record));
    }

    private function patch(JigCheckRecord $record, Member $member, HTTPRequest $request): HTTPResponse
    {
        if (!Sabotage::isOn('matrix-guard') && !$record->canEdit($member)) {
            return $this->error(403, 'forbidden');
        }
        $data = json_decode((string) $request->getBody(), true);
        if (!is_array($data)) {
            return $this->error(400, 'invalid_json');
        }
        foreach (JigCheckController::WRITABLE_KEYS as $key) {
            if (array_key_exists($key, $data) && is_string($data[$key])) {
                $record->{ucfirst($key)} = $data[$key];
            }
        }
        if ($request->getVar('mutate')) {
            $record->Code = 'mutated-' . bin2hex(random_bytes(4));
        }
        $record->write();
        return $this->json($this->shape($record));
    }

    private function publish(JigCheckRecord $record, Member $member): HTTPResponse
    {
        if (!Sabotage::isOn('matrix-guard') && !$record->canPublish($member)) {
            return $this->error(403, 'forbidden');
        }
        $record->publishSingle();
        return $this->json($this->shape($record));
    }

    private function findRecord(string $id): ?JigCheckRecord
    {
        if (!ctype_digit($id)) {
            return null;
        }
        return Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->byID($id);
    }

    private function shape(JigCheckRecord $record): array
    {
        return [
            'id' => (int) $record->ID,
            'title' => (string) $record->Title,
            'content' => (string) $record->Content,
            'code' => (string) $record->Code,
        ];
    }

    private function json(array $data, int $status = 200): HTTPResponse
    {
        return HTTPResponse::create(json_encode($data), $status)->addHeader('Content-Type', 'application/json');
    }

    private function error(int $status, string $code): HTTPResponse
    {
        return $this->json([
            'status' => 'error',
            'errors' => [['type' => 'error', 'code' => $code, 'value' => $code]],
        ], $status);
    }
}
