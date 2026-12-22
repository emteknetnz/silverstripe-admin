<?php

namespace SilverStripe\Admin\Tests\CMSEditLinkExtensionTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class CMSEditModelAdmin extends ModelAdmin implements TestOnly
{
    private static $url_segment = 'cms-edit-test';

    private static $managed_models = [
        'belongsHere' => ManagedDataObject::class,
    ];

    public function getCMSEditLinkForManagedDataObject(DataObject $obj): string
    {
        return 'admin/cms-edit-test/belongsHere/EditForm/field/belongsHere/item/' . $obj->ID;
    }
}
