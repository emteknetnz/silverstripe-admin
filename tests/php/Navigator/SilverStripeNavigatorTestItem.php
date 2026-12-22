<?php

namespace SilverStripe\Admin\Tests\Navigator;

use SilverStripe\Admin\Navigator\SilverStripeNavigatorItem;
use SilverStripe\Dev\TestOnly;

class SilverStripeNavigatorTestItem extends SilverStripeNavigatorItem implements TestOnly
{
    public function getTitle()
    {
        return SilverStripeNavigatorTestItem::class;
    }

    public function getHTML()
    {
        return null;
    }
}
