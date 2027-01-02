<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Forms\FormFactory;

class RefusingFormFactory extends ContextFormFactory
{
    public function getForm(?RequestHandler $controller = null, $name = FormFactory::DEFAULT_NAME, $context = [])
    {
        throw new ApiException(422, 'validation_failed', 'This form has no file.', 'Name');
    }
}
