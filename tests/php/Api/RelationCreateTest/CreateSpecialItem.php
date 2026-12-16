<?php

namespace SilverStripe\Admin\Tests\Api\RelationCreateTest;

class CreateSpecialItem extends CreateItem
{
    private static string $table_name = 'CreateSpecialItem';

    private static ?string $class_description = 'A special item';
}
