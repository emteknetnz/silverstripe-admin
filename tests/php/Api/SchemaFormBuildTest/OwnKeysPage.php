<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFormBuildTest;

use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class OwnKeysPage extends SiteTree implements TestOnly
{
    private static string $table_name = 'SchemaFormBuildTest_OwnKeysPage';

    private static array $own_keys = [];

    public function getApiWritableFields(
        Member $member,
        string $variant = '',
        bool $isReadOnlyListIgnored = false
    ): array {
        return $variant === 'settings' && $isReadOnlyListIgnored ? static::config()->get('own_keys') : [];
    }
}
