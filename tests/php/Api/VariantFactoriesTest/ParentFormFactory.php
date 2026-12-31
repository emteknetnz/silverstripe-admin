<?php

namespace SilverStripe\Admin\Tests\Api\VariantFactoriesTest;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormFactory;
use SilverStripe\Forms\TextField;

class ParentFormFactory implements FormFactory, TestOnly
{
    public function getForm(?RequestHandler $controller = null, $name = FormFactory::DEFAULT_NAME, $context = [])
    {
        $fields = FieldList::create(TextField::create('ParentMarker'));
        return Form::create($controller, $name, $fields, FieldList::create());
    }

    public function getRequiredContext()
    {
        return ['Record'];
    }
}
