<?php

namespace SilverStripe\Admin\Tests;

use SilverStripe\Admin\Tests\ModelAdminTest\Contact;
use SilverStripe\Admin\Tests\ModelAdminTest\MultiModelAdmin;
use SilverStripe\Admin\Tests\ModelAdminTest\Player;
use SilverStripe\Dev\FunctionalTest;

class ModelAdminTest extends FunctionalTest
{
    protected static $fixture_file = 'ModelAdminTest.yml';

    protected static $extra_dataobjects = [
        ModelAdminTest\Contact::class,
        ModelAdminTest\ContactSubclass::class,
        ModelAdminTest\Player::class,
    ];

    public function testGetManagedModels()
    {
        $admin = new MultiModelAdmin();
        $models = $admin->getManagedModels();
        $this->assertEquals(
            [
                'dataClass' => Contact::class,
                'title' => 'Contacts',
            ],
            $models[Contact::class]
        );
        $this->assertEquals(
            [
                'dataClass' => Player::class,
                'title' => 'Ice Hockey Players'
            ],
            $models['Player']
        );
        $this->assertEquals(
            [
                'dataClass' => Player::class,
                'title' => 'Rugby Players'
             ],
            $models[Player::class]
        );
        $this->assertEquals(
            [
                'dataClass' => Player::class,
                'title' => 'Cricket Players',
            ],
            $models['cricket-players']
        );
    }
}
