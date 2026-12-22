<?php

namespace SilverStripe\Admin\Tests\UsedOnTableTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

// This class is fairly similar to an ElementalArea, its purpose to
// a) connect InnerObj to OuterObs in UsedOnTableText_ExtTest_Extension
// b) removed from the UsedOnTable results in UsedOnTableText_ExtTest_Extension

class ExtTestMiddle extends DataObject implements TestOnly
{

    private static $table_name = 'TestOnly_UsedOnTableTest_ExtTest_Middle';

    private static $has_one = [
        // linking test
        'InnerObj' => ExtTestInner::class,
        // exclusion test
        'ThingObj' => ExtTestUsedThing::class,
    ];

    private static $has_many = [
        'OuterObjs' => ExtTestOuter::class,
    ];
}
