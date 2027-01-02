<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormFactory;
use SilverStripe\Forms\TextField;

class PlainFormFactory implements FormFactory, TestOnly
{
    public function getForm(?RequestHandler $controller = null, $name = FormFactory::DEFAULT_NAME, $context = [])
    {
        return Form::create($controller, $name, FieldList::create(TextField::create('Name')), FieldList::create());
    }

    public function getRequiredContext()
    {
        return [];
    }
}
