<?php

namespace SilverStripe\Admin\Tests\Api\WritableSeamMoveTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * @property string $Title
 * @property string $Secret
 */
class SeamNote extends DataObject implements TestOnly
{
    private static string $table_name = 'WritableSeamMoveTest_SeamNote';

    private static array $db = [
        'Title' => 'Varchar',
        'Secret' => 'Varchar',
    ];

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

    public function getApiWritableFields(Member $member): array
    {
        return ['Title'];
    }
}
