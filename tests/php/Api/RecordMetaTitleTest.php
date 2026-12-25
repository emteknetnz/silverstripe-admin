<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RecordMetaTitleTest\MetaTitleRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Member;

class RecordMetaTitleTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        MetaTitleRecord::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => MetaTitleRecord::class, 'module' => 'meta-title-test', 'name' => 'records'],
            ['class' => Member::class],
        ]);
    }

    private function createRecord(string $title, string $code): MetaTitleRecord
    {
        $record = MetaTitleRecord::create(['Title' => $title, 'Code' => $code]);
        $record->write();
        return $record;
    }

    private function createMember(array $data): Member
    {
        $member = Member::create($data);
        $member->write();
        return $member;
    }

    private function readMetaTitle(string $url): ?string
    {
        $this->actAs('administrator');
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        return json_decode((string) $response->getBody(), true)['meta']['title'] ?? null;
    }

    public function testRecordMetaTitleIsItsGetTitleAsPlainText(): void
    {
        $record = $this->createRecord('Tom & <Jerry>', 'R-1');
        $this->assertSame(
            'Tom & <Jerry> (R-1)',
            $this->readMetaTitle('admin/api/meta-title-test/records/' . $record->ID)
        );
    }

    public function testMemberMetaTitleIsItsGetTitleThoughAMemberHasNoTitleField(): void
    {
        $member = $this->createMember([
            'FirstName' => 'Jig',
            'Surname' => 'Editor',
            'Email' => 'meta-title-member@example.com',
        ]);
        $this->assertSame('Editor, Jig', $this->readMetaTitle('admin/api/framework/members/' . $member->ID));
    }

    public function testRecordWhoseGetTitleGivesNothingHasAnEmptyTitle(): void
    {
        $member = $this->createMember(['Email' => 'meta-title-blank@example.com']);
        $this->assertSame('', $this->readMetaTitle('admin/api/framework/members/' . $member->ID));
    }

    public function testListRowMetaTitleIsItsGetTitle(): void
    {
        $this->createRecord('One', 'R-1');
        $this->createRecord('Two', 'R-2');
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/meta-title-test/records', 'paged-list');
        $this->assertStatus(200, $response);
        $items = json_decode((string) $response->getBody(), true)['items'];
        $this->assertCount(2, $items);
        $this->assertSame(['One (R-1)', 'Two (R-2)'], array_column(array_column($items, 'meta'), 'title'));
    }
}
