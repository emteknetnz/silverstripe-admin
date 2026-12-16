<?php

namespace SilverStripe\Admin\Tests\Api\ListBatchTest;

use SilverStripe\Forms\TextField;

class BatchItemChild extends BatchItem
{
    private static string $table_name = 'ListBatchItemChild';

    private static array $db = [
        'Extra' => 'Varchar',
    ];

    public function getCMSFields()
    {
        $fields = parent::getCMSFields();
        $fields->push(TextField::create('Extra'));
        return $fields;
    }
}
