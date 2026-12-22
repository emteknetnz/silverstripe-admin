<?php

namespace SilverStripe\Admin\Tests\Navigator;

use SilverStripe\Admin\Navigator\SilverStripeNavigator;
use SilverStripe\Admin\Navigator\SilverStripeNavigatorItemUnversioned;
use SilverStripe\Dev\SapphireTest;

class SilverStripeNavigatorTest extends SapphireTest
{
    protected static $extra_dataobjects = [
        UnversionedRecord::class,
    ];

    public function testGetItemsAutoDiscovery(): void
    {
        $record = new UnversionedRecord();
        $record->PreviewLinkTestProperty = 'some-value';
        $record->write();
        $navigator = new SilverStripeNavigator($record);
        $classes = array_map('get_class', $navigator->getItems()->toArray());
        $this->assertContains(SilverStripeNavigatorTestItem::class, $classes);
    }

    public function testGetItemsUnversioned(): void
    {
        $record = new UnversionedRecord();
        $record->previewLinkTestProperty = 'some-value';
        $record->write();
        $navigator = new SilverStripeNavigator($record);
        $classes = array_map('get_class', $navigator->getItems()->toArray());
        // Has the unversioned link
        $this->assertContains(SilverStripeNavigatorItemUnversioned::class, $classes);
    }

    public function testCanViewUnversioned(): void
    {
        $record = new UnversionedRecord();
        $record->write();
        $unversionedLinkItem = new SilverStripeNavigatorItemUnversioned($record);
        // Cannot view unversioned link when there's no preview link
        $this->assertFalse($unversionedLinkItem->canView());
        $record->previewLinkTestProperty = 'some-value';
        // Can view unversioned link
        $this->assertTrue($unversionedLinkItem->canView());
    }
}
