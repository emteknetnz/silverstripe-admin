<?php

namespace SilverStripe\Admin\Tests\Api\RecordMetaTitleTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class MetaTitleRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'MetaTitleRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    public function getTitle(): string
    {
        return $this->getField('Title') . ' (' . $this->Code . ')';
    }
}
