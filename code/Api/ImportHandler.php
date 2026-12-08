<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Member;

/**
 * POST /<resource>:import. Validates the body, then runs the rows in the request or hands them to a JobQueue.
 */
class ImportHandler implements CollectionActionHandler
{
    use Configurable;

    private const MAX_BYTES = 1048576;

    private static int $sync_limit = 500;

    public function handle(array $action, array $data, Member $member): HTTPResponse
    {
        $csv = $data['csv'] ?? null;
        if (!is_string($csv) || strlen($csv) > ImportHandler::MAX_BYTES) {
            throw new ApiException(422, 'validation_failed', 'csv must be text of at most 1048576 bytes.', 'csv');
        }
        $isDryRun = $data['dryRun'] ?? false;
        if (!is_bool($isDryRun)) {
            throw new ApiException(422, 'validation_failed', 'dryRun must be true or false.', 'dryRun');
        }
        $workData = ['module' => $action['module'], 'resource' => $action['resource'], 'csv' => $csv, 'dryRun' => $isDryRun];
        $work = ImportWork::create();
        $rows = $work->parse($workData, $member);
        if (!$isDryRun && count($rows) > $this->config()->get('sync_limit') && Injector::inst()->has(JobQueue::class)) {
            return Injector::inst()->get(JobQueue::class)->queue(ImportWork::class, $workData, $member);
        }
        $result = $work->import($workData, $rows, $member);
        if (!$isDryRun && $result['errors']) {
            throw new ApiErrors(422, $result['errors']);
        }
        return $this->createResponse($result);
    }

    private function createResponse(array $result): HTTPResponse
    {
        return HTTPResponse::create(json_encode($result, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 200)
            ->addHeader('Content-Type', 'application/json');
    }
}
