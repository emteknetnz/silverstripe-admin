<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\ORM\DataObject;

/**
 * Implemented by the handler of a record operation that can reach other records. A batch then counts a record that an
 * earlier record of the same batch brought to the end state as a success, and does not run the handler on it.
 */
interface RecordOperationEndState
{
    public function isDone(DataObject $record): bool;
}
