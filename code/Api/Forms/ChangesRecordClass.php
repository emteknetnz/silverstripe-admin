<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Forms;

use SilverStripe\ORM\DataObject;

/**
 * A form field whose value may fit another class only, such as a PDF in place of an image. A save that sends the
 * field writes the record as that class.
 */
interface ChangesRecordClass
{
    /**
     * @param mixed $value The value that was sent
     * @return class-string<DataObject>|null Null to keep the class of the record
     */
    public function findNewClass(DataObject $record, mixed $value): ?string;
}
