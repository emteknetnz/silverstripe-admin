<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Forms\BuildsAttributes;
use SilverStripe\Forms\Form;

class AttributesFormFactory extends ContextFormFactory implements BuildsAttributes
{
    public static int $buildCount = 0;

    public function buildAttributes(Form $form, array $context): array
    {
        AttributesFormFactory::$buildCount++;
        $name = $form->Fields()->dataFieldByName('Name')->dataValue();
        return match ($name) {
            'blank' => ['a' => null, 'b' => ''],
            'nothing' => [],
            'refused' => throw new ApiException(422, 'validation_failed', 'This name has no address.', 'Name'),
            default => [
                'zebra' => $name,
                'context' => json_encode($context),
                'width' => 600,
                'none' => null,
                'ratio' => 1.5,
                'empty' => '',
                'zero' => 0,
                'apple' => 'last',
            ],
        };
    }
}
