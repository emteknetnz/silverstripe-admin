<?php

namespace SilverStripe\Admin\Tests\Api\DataActionsTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class CopyPageHandler implements TestOnly
{
    public function handle(ApiContext $context, array $data): DataObject
    {
        $copy = $context->getRecord()->duplicate();
        $copy->Title = 'Copy of ' . $context->getRecord()->Title;
        $copy->URLSegment = 'share-me-copy';
        $copy->write();
        return $copy;
    }
}
