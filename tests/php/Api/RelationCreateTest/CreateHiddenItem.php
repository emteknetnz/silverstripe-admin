<?php

namespace SilverStripe\Admin\Tests\Api\RelationCreateTest;

use SilverStripe\ORM\HiddenClass;

class CreateHiddenItem extends CreateItem implements HiddenClass
{
    private static string $table_name = 'CreateHiddenItem';
}
