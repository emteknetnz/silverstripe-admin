<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Dev\TestOnly;
use SilverStripe\View\Embed\Embeddable;

/**
 * The embed that the routes of ApiRoutes read, with no request
 */
class ApiRoutesEmbed implements Embeddable, TestOnly
{
    public function __construct(string $url)
    {
    }

    public function getWidth(): int
    {
        return 480;
    }

    public function getHeight(): int
    {
        return 270;
    }

    public function getPreviewURL(): string
    {
        return '/conformance.png';
    }

    public function getName(): string
    {
        return 'Conformance';
    }

    public function getType(): string
    {
        return 'video';
    }

    public function validate(): bool
    {
        return true;
    }
}
