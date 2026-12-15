<?php

namespace SilverStripe\Admin\Tests\Checks;

class JigCheckRoutes
{
    public static function routes(): array
    {
        return [
            [
                'method' => 'GET',
                'template' => '/jig-check/records',
                'list' => true,
                'writesLive' => false,
                'schema' => 'test:jig-check-list',
                'body' => null,
            ],
            [
                'method' => 'GET',
                'template' => '/jig-check/records/{id}',
                'writesLive' => false,
                'schema' => 'test:jig-check-record',
                'body' => null,
            ],
            [
                'method' => 'PATCH',
                'template' => '/jig-check/records/{id}',
                'writesLive' => false,
                'schema' => 'test:jig-check-record',
                'body' => ['title' => 'Round trip title', 'content' => 'Round trip content'],
            ],
            [
                'method' => 'POST',
                'template' => '/jig-check/records/{id}/publish',
                'writesLive' => true,
                'schema' => 'test:jig-check-record',
                'body' => null,
            ],
        ];
    }
}
