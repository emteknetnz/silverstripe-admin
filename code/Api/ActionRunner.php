<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\ORM\DataObject;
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
            if ($entry['collection'] ?? false) {
                continue;
            }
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

    /**
     * @return array|DataObject|HTTPResponse|null What the handler returned: null, an array answer, a new record or a finished response such as a 202
     */
    public function run(ApiContext $context, array $entry, array $data): array|DataObject|HTTPResponse|null
    {
        $handler = Injector::inst()->get($entry['handler']);
        $conn = DB::get_conn();
        // withTransaction() catches only Exception, so a PHP Error would leave the transaction open
        $conn->transactionStart();
        try {
            $result = $handler->handle($context, $data);
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
        return $result;
    }

    /**
     * Runs the action on each ID in its own transaction. Every ID ends up in exactly one of items, removed and errors.
     *
     * @param int[] $ids
     * @return array{items: array, removed: int[], errors: array}
     */
    public function runBatch(HTTPRequest $request, string $module, string $resource, string $name, array $ids, array $data): array
    {
        $result = ['items' => [], 'removed' => [], 'errors' => []];
        foreach ($ids as $id) {
            try {
                $context = RecordResolver::singleton()->resolveRecord($request, $module, $resource, (string) $id);
                $entry = $this->assertAllowed($context, $name);
                $this->run($context, $entry, $data);
                $fresh = DataObject::get($context->getEntry()->getClassName())->byID($id);
                if ($fresh) {
                    $result['items'][] = RecordRepresenter::singleton()->representListItem($context->getEntry(), $fresh);
                } else {
                    $result['removed'][] = $id;
                }
            } catch (ApiException $e) {
                $error = json_decode($e->getResponse()->getBody(), true)['errors'][0];
                $result['errors'][] = $error + ['id' => $id];
            } catch (ValidationException $e) {
                $result['errors'][] = ['type' => 'error', 'code' => 'validation_failed', 'value' => strip_tags($e->getMessage()), 'id' => $id];
            } catch (Throwable) {
                $result['errors'][] = ['type' => 'error', 'code' => 'action_failed', 'value' => 'The action failed.', 'id' => $id];
            }
        }
        return $result;
    }
}
