<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Assets\Folder;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Versioned\Versioned;

/**
 * Answers a GET that writes a folder to the live stage, which no real route does, so the table check can show that it skips a GET
 */
class TableCheckTestController extends Controller implements TestOnly
{
    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        $this->setRequest($request);
        $this->pushCurrent();
        try {
            return Versioned::withVersionedMode(function () use ($request) {
                Versioned::set_stage(Versioned::DRAFT);
                $folder = Folder::get()->byID((string) $request->getVar('id'));
                $folder->Title = 'written-by-a-get';
                $folder->write();
                $folder->publishSingle();
                return HTTPResponse::create(json_encode(['items' => []]), 200)->addHeader('Content-Type', 'application/json');
            });
        } finally {
            $this->popCurrent();
        }
    }
}
