<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Versioned\Versioned;

class TableCheckTestController extends Controller implements TestOnly
{
    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        $this->setRequest($request);
        $this->pushCurrent();
        try {
            return Versioned::withVersionedMode(function () use ($request) {
                Versioned::set_stage(Versioned::DRAFT);
                $record = Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->byID((string) $request->getVar('id'));
                $record->publishSingle();
                if ($request->getVar('status') === '204') {
                    return HTTPResponse::create('', 204);
                }
                $data = [
                    'id' => (int) $record->ID,
                    'title' => (string) $record->Title,
                    'content' => (string) $record->Content,
                    'code' => (string) $record->Code,
                ];
                return HTTPResponse::create(json_encode($data), 200)->addHeader('Content-Type', 'application/json');
            });
        } finally {
            $this->popCurrent();
        }
    }
}
