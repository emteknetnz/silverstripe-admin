<?php

namespace SilverStripe\Admin\Tests\ComponentRegistryTest;

use SilverStripe\Dev\TestOnly;

class RegistryComponentField extends RegistryField implements TestOnly
{
    protected $schemaComponent = 'RegistryComponent';
}
