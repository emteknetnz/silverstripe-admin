<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

/**
 * A list filter that names the values a client can offer, sent as filterOptions in the API root.
 */
interface ListFilterOptions
{
    /**
     * @return array<int, array{value: string, title: string}> Empty when there is nothing to offer
     */
    public function getOptions(): array;
}
