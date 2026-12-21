<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Extensions;

use SilverStripe\Core\Extension;
use SilverStripe\ORM\DataObject;

/**
 * Puts back the values that a partial write did not send, once the other onBeforeWrite() hooks have run. A hook such
 * as FileLinkTracking cleans every HTML field of the record on any write, which would change HTML that was never sent.
 * Runs after FileLinkTracking by config order (_config/api.yml).
 *
 * @extends Extension<DataObject>
 */
class KeptFieldsExtension extends Extension
{
    /**
     * @var array<string, mixed>
     */
    private array $keptValues = [];

    /**
     * @param array<string, mixed> $values Raw value by model field name, restored on the next write only
     */
    public function setApiKeptValues(array $values): void
    {
        $this->keptValues = $values;
    }

    protected function onBeforeWrite(): void
    {
        foreach ($this->keptValues as $name => $value) {
            $this->getOwner()->setField($name, $value);
        }
        $this->keptValues = [];
    }
}
