<?php

namespace SilverStripe\Admin\Tests\ModelAdminTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class MultiModelAdmin extends ModelAdmin implements TestOnly
{
    private static $url_segment = 'multi';

    private static $managed_models = [
        Contact::class,
        'Player' => [
            'dataClass' => Player::class,
            'title' => 'Ice Hockey Players',
        ],
        Player::class => [
            'title' => 'Rugby Players',
        ],
        'cricket-players' => [
            'dataClass' => Player::class,
            'title' => 'Cricket Players',
        ],
    ];
}
