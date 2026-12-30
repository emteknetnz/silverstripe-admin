<?php

namespace SilverStripe\Admin\Tests\Api\LiveTableGuardScopeTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use SilverStripe\Versioned\Versioned;

/**
 * A title of a write or a delete picks the raw SQL that the hook runs on a live table.
 */
class ScopeRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'LiveTableGuardScopeTest_Record';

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
        match ($this->Title) {
            'Change own row' => $this->changeOwnRow(),
            'Change own child row' => $this->changeOwnChildRow('Changed by hook'),
            'Change own child row to an equal number' => $this->changeOwnChildRow('1e1'),
            'Add row' => $this->addRow(),
            'Remove own row' => DB::prepared_query(
                'DELETE FROM "LiveTableGuardScopeTest_Record_Live" WHERE "ID" = ?',
                [$this->ID]
            ),
            'Remove other row' => DB::prepared_query(
                'DELETE FROM "LiveTableGuardScopeTest_Record_Live" WHERE "ID" <> ?',
                [$this->ID]
            ),
            'Change other row' => $this->changeOtherRow(),
            default => null,
        };
    }

    protected function onBeforeDelete()
    {
        parent::onBeforeDelete();
        match ($this->Title) {
            'Delete: change own row' => $this->changeOwnRow(),
            'Delete: add row' => $this->addRow(),
            'Delete: change other row' => $this->changeOtherRow(),
            default => null,
        };
    }

    private function changeOwnRow(): void
    {
        DB::prepared_query(
            'UPDATE "LiveTableGuardScopeTest_Record_Live" SET "Title" = ? WHERE "ID" = ?',
            ['Changed by hook', $this->ID]
        );
    }

    private function changeOwnChildRow(string $note): void
    {
        DB::prepared_query(
            'UPDATE "LiveTableGuardScopeTest_Child_Live" SET "Note" = ? WHERE "ID" = ?',
            [$note, $this->ID]
        );
    }

    private function changeOtherRow(): void
    {
        DB::prepared_query(
            'UPDATE "LiveTableGuardScopeTest_Record_Live" SET "Title" = ? WHERE "ID" <> ?',
            ['Changed by hook', $this->ID]
        );
    }

    private function addRow(): void
    {
        DB::prepared_query(
            'INSERT INTO "LiveTableGuardScopeTest_Record_Live" ("ID", "Title") VALUES (?, ?)',
            [999999, 'Added by hook']
        );
    }
}
