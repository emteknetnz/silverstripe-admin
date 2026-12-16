<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Extension;
use SilverStripe\ORM\DataObject;

/**
 * The default changeApiClass(): the record as an instance of the new class. A model that defines the method itself
 * wins, because an extension method is only called when the class has none.
 *
 * @extends Extension<DataObject>
 */
class ClassChangeExtension extends Extension
{
    public function changeApiClass(string $className): DataObject
    {
        /** @var class-string<DataObject> $className */
        return $this->getOwner()->newClassInstance($className);
    }
}
