<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DB;
use Throwable;

/**
 * Runs a registered action on one record, inside a transaction.
 */
class ActionRunner
{
    use Injectable;

    /**
     * @return array The action entry
     * @throws ApiException 404 for an unknown name, 422 action_not_available, 403 forbidden
     */
    public function assertAllowed(ApiContext $context, string $name): array
    {
        $entries = ActionRegistry::singleton()->findByName($name);
        if (!$entries) {
            throw RecordResolver::singleton()->createNotFound();
        }
        $record = $context->getRecord();
        foreach ($entries as $entry) {
            foreach ($entry['classes'] as $className) {
                if (!$record instanceof $className) {
                    continue;
                }
                if ($context->isLive() || !$record->{$entry['can']}($context->getMember())) {
                    throw new ApiException(403, 'forbidden', 'You cannot run this action on this record.');
                }
                return $entry;
            }
        }
        throw new ApiException(422, 'action_not_available', 'The action does not apply to this record.');
    }

    public function run(ApiContext $context, array $entry, array $data): void
    {
        $handler = Injector::inst()->get($entry['handler']);
        $conn = DB::get_conn();
        // withTransaction() catches only Exception, so a PHP Error would leave the transaction open
        $conn->transactionStart();
        try {
            $handler->handle($context, $data);
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
    }
}
