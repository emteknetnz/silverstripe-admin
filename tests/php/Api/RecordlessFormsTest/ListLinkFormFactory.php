<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFormsTest;

use SilverStripe\Admin\Forms\LinkFormFactory;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\CheckboxSetField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;

class ListLinkFormFactory extends LinkFormFactory implements TestOnly
{
    protected function getFormFields($controller, $name, $context)
    {
        return FieldList::create([
            TextField::create('Link', 'Link'),
            CheckboxSetField::create('Kinds[]', 'Kinds', ['a' => 'A', 'b' => 'B']),
        ]);
    }
}
