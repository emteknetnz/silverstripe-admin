<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Forms\FormFactory;

class NoFormFactory extends ContextFormFactory
{
    public function getForm(?RequestHandler $controller = null, $name = FormFactory::DEFAULT_NAME, $context = [])
    {
        return null;
    }
}
