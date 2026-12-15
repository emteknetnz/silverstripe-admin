<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use RuntimeException;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Permission;

class ProbePermissionTestController extends Controller implements TestOnly
{
    private static array $allowed_actions = ['item', 'both', 'forms', 'fail'];

    public function item(): HTTPResponse
    {
        return $this->respondTo(Permission::check('CMS_ACCESS'));
    }

    public function both(): HTTPResponse
    {
        return $this->respondTo(Permission::check(['CMS_ACCESS_CMSMain', 'EDIT_SITECONFIG']));
    }

    public function forms(): HTTPResponse
    {
        Form::create($this, 'ProbeFirstForm', FieldList::create(), FieldList::create());
        Form::create($this, 'ProbeSecondForm', FieldList::create(), FieldList::create());
        return HTTPResponse::create('ok', 200);
    }

    public function fail(): void
    {
        Permission::check('CMS_ACCESS');
        throw new RuntimeException('probe permission test failure');
    }

    private function respondTo(bool $allowed): HTTPResponse
    {
        return $allowed ? HTTPResponse::create('ok', 200) : HTTPResponse::create('', 403);
    }
}
