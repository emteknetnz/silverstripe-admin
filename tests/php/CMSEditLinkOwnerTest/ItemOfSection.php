<?php

namespace SilverStripe\Admin\Tests\CMSEditLinkOwnerTest;

use SilverStripe\Admin\CMSEditLinkExtension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

/**
 * @method SectionOfPage Section()
 * @method SectionOfPage Related()
 */
class ItemOfSection extends DataObject implements TestOnly
{
    private static string $table_name = 'CMSEditLinkOwnerTest_ItemOfSection';

    private static string $cms_edit_owner = 'Section';

    private static array $db = [
        'Name' => 'Varchar(255)',
    ];

    private static array $has_one = [
        'Section' => SectionOfPage::class,
        'Related' => SectionOfPage::class,
    ];

    private static array $extensions = [
        CMSEditLinkExtension::class,
    ];
}
