<?php

namespace SilverStripe\Admin\Tests\CMSEditLinkOwnerTest;

use SilverStripe\CMS\Tests\CMSEditLinkExtensionTest\BelongsToPage;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\HasManyList;

/**
 * @method HasManyList<ItemOfSection> Items()
 */
class SectionOfPage extends BelongsToPage implements TestOnly
{
    private static string $table_name = 'CMSEditLinkOwnerTest_SectionOfPage';

    private static array $has_many = [
        'Items' => ItemOfSection::class . '.Section',
    ];
}
