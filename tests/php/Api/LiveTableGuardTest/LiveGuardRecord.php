<?php

namespace SilverStripe\Admin\Tests\Api\LiveTableGuardTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use SilverStripe\Versioned\Versioned;

class LiveGuardRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'LiveGuardRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $extensions = [
        Versioned::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }

    public function canDelete($member = null)
    {
        return true;
    }

    protected function onAfterWrite()
    {
        parent::onAfterWrite();
        if ($this->Title === 'Touch live') {
            $this->changeLiveTable();
        }
    }

    protected function onBeforeDelete()
    {
        parent::onBeforeDelete();
        if ($this->Title === 'Delete touches live') {
            $this->changeLiveTable();
        }
    }

    private function changeLiveTable(): void
    {
        DB::prepared_query('UPDATE "LiveGuardRecord_Live" SET "Title" = ?', ['Changed by hook']);
    }
}
