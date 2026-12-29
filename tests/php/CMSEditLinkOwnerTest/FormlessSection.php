<?php

namespace SilverStripe\Admin\Tests\CMSEditLinkOwnerTest;

use RuntimeException;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;

class FormlessSection extends SectionOfPage implements TestOnly
{
    private static string $table_name = 'CMSEditLinkOwnerTest_FormlessSection';

    public function getCMSFields(): FieldList
    {
        throw new RuntimeException('The form was built');
    }
}
