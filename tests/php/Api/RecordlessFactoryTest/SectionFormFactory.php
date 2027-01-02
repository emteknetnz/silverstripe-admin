<?php

namespace SilverStripe\Admin\Tests\Api\RecordlessFactoryTest;

class SectionFormFactory extends ContextFormFactory
{
    public function getRequiredPermission(): string
    {
        return 'CMS_ACCESS_AssetAdmin';
    }
}
