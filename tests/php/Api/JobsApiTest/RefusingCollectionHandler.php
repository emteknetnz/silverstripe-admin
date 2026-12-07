<?php

namespace SilverStripe\Admin\Tests\Api\JobsApiTest;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\CollectionActionHandler;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class RefusingCollectionHandler implements CollectionActionHandler, TestOnly
{
    public function handle(array $action, array $data, Member $member): HTTPResponse
    {
        $page = SiteTree::get()->byID($data['pageID']);
        $page->Title = 'Changed';
        $page->write();
        throw new ApiException(418, 'test_refused', 'Refused.');
    }
}
