<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

use SilverStripe\Admin\Forms\RecordlessFormFactory;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormFactory;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\Validation\RequiredFieldsValidator;

class ContextFormFactory implements RecordlessFormFactory, TestOnly
{
    public function getForm(?RequestHandler $controller = null, $name = FormFactory::DEFAULT_NAME, $context = [])
    {
        return Form::create(
            $controller,
            $name,
            FieldList::create(
                TextField::create('Name'),
                TextField::create('Seen', null, json_encode($context))
            ),
            FieldList::create(),
            RequiredFieldsValidator::create(['Name'])
        );
    }

    public function getRequiredContext()
    {
        return [];
    }

    public function getContextKeys(): array
    {
        return [
            'flag' => ['name' => 'Flag', 'type' => 'bool'],
            'count' => ['name' => 'Count', 'type' => 'int'],
            'label' => ['name' => 'Label', 'type' => 'string'],
        ];
    }

    public function getRequiredPermission(): string
    {
        return 'CMS_ACCESS';
    }
}
