<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\LinkField\Models\Link;
use SilverStripe\LinkField\Models\SiteTreeLink;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Group;
use SilverStripe\Versioned\Versioned;
use stdClass;

class LinkFieldApiTest extends ApiTestCase
{
    private int $ownerPageID = 0;

    private int $targetPageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $owner = Page::create(['Title' => 'Owner Page', 'URLSegment' => 'link-owner']);
        $owner->write();
        $this->ownerPageID = $owner->ID;
        $target = Page::create(['Title' => 'Target Page', 'URLSegment' => 'link-target']);
        $target->write();
        $this->targetPageID = $target->ID;
    }

    public function testNewSchemaOfLinkClassNamesFormAndHoldsFields(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('linkfield/links/new/schema', ['context' => ['class' => SiteTreeLink::class]], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('ApiForm_links_new', $body['schema']['name']);
        $this->assertCount(1, $this->findFields($body['schema']['fields'], 'PageID'));
        $this->assertCount(1, $this->findFields($body['schema']['fields'], 'LinkText'));
        $this->assertCount(0, $this->findFields($body['schema']['fields'], 'OwnerID'));
        $this->assertCount(0, $this->findFields($body['schema']['fields'], 'Owner'));
        $this->assertCount(0, $this->findFields($body['schema']['fields'], 'OwnerRelation'));
    }

    public function testEditorCreatesLinkAndReferencesItFromPage(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('linkfield/links', ['ClassName' => SiteTreeLink::class, 'PageID' => $this->targetPageID, 'LinkText' => 'Footer']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertIsInt($body['ID']);
        $this->assertGreaterThan(0, $body['ID']);
        $linkID = $body['ID'];
        $this->assertSame(SiteTreeLink::class, $body['meta']['className']);
        $this->assertSame('Footer', $body['LinkText']);
        $this->assertStringEndsWith("/admin/api/linkfield/links/$linkID", $response->getHeader('Location'));
        $response = $this->apiPatch("cms/pages/{$this->ownerPageID}", ['FooterLinkID' => $linkID]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($linkID, $this->decode($response)['FooterLinkID']);
        $response = $this->apiGet("cms/pages/{$this->ownerPageID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($linkID, $this->decode($response)['FooterLinkID']);
        $link = $this->readDraftLink($linkID);
        $this->assertSame($this->ownerPageID, (int) $link->OwnerID);
        $this->assertSame('Page', $link->OwnerClass);
        $this->assertSame('FooterLink', $link->OwnerRelation);
        $this->assertSame($this->targetPageID, (int) $link->PageID);
        $this->assertSame(SiteTreeLink::class, $link->ClassName);
        $owner = Versioned::get_by_stage(Page::class, Versioned::DRAFT)->byID($this->ownerPageID);
        $this->assertSame($linkID, (int) $owner->FooterLinkID);
    }

    public function testEditorReadsAndChangesOwnedLink(): void
    {
        $id = $this->createOwnedLink($this->getOwnerPage(), 'Before');
        $this->actAs('editor');
        $response = $this->apiGet("linkfield/links/$id");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($id, $body['ID']);
        $this->assertSame('Before', $body['LinkText']);
        $this->assertSame(SiteTreeLink::class, $body['meta']['className']);
        $response = $this->apiPatch("linkfield/links/$id", ['LinkText' => 'After']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('After', $this->decode($response)['LinkText']);
        $link = $this->readDraftLink($id);
        $this->assertSame('After', $link->LinkText);
        $this->assertSame($this->targetPageID, (int) $link->PageID);
    }

    public function testViewerPatchOfOwnedLinkIsForbidden(): void
    {
        $id = $this->createOwnedLink($this->getOwnerPage(), 'Before');
        $this->actAs('viewer');
        $response = $this->apiPatch("linkfield/links/$id", ['LinkText' => 'Hacked']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame('Before', $this->readDraftLink($id)->LinkText);
    }

    public function testViewerReadsLinkOfViewablePageAndNotOfHiddenPage(): void
    {
        $publicID = $this->createOwnedLink($this->getOwnerPage(), 'Public');
        $hidden = Page::create(['Title' => 'Hidden Page', 'URLSegment' => 'link-hidden', 'CanViewType' => 'OnlyTheseUsers']);
        $hidden->write();
        $hidden->ViewerGroups()->add(Group::get()->filter('Title', 'api-admin')->first());
        $hiddenID = $this->createOwnedLink($hidden, 'Hidden');
        $this->actAs('viewer');
        $response = $this->apiGet("linkfield/links/$publicID");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($publicID, $this->decode($response)['ID']);
        $response = $this->apiGet("linkfield/links/$hiddenID");
        $this->assertApiError($response, 404, 'not_found');
        $this->assertStringNotContainsString('Hidden', $response->getBody());
    }

    public function testPublishingPagePutsOwnedLinkOnLive(): void
    {
        $id = $this->createOwnedLink($this->getOwnerPage(), 'Published');
        $this->assertNull(Versioned::get_by_stage(Link::class, Versioned::LIVE)->byID($id));
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->ownerPageID}:publish", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $live = Versioned::get_by_stage(Link::class, Versioned::LIVE)->byID($id);
        $this->assertNotNull($live);
        $this->assertSame(SiteTreeLink::class, $live->ClassName);
        $this->assertSame('Published', $live->LinkText);
    }

    public function testOrphanLinkIsCreatedButOnlyAdminCanRead(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('linkfield/links', ['ClassName' => SiteTreeLink::class, 'PageID' => $this->targetPageID, 'LinkText' => 'Orphan']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertIsInt($body['ID']);
        $this->assertGreaterThan(0, $body['ID']);
        $id = $body['ID'];
        $this->assertApiError($this->apiGet("linkfield/links/$id"), 404, 'not_found');
        $this->actAs('admin');
        $response = $this->apiGet("linkfield/links/$id");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($id, $body['ID']);
        $this->assertSame('Orphan', $body['LinkText']);
        $this->assertSame(0, (int) $this->readDraftLink($id)->OwnerID);
    }

    public static function provideCreateIsRefused(): array
    {
        return [
            'unserved class' => [
                'body' => ['ClassName' => SiteTree::class, 'LinkText' => 'X'],
                'code' => 'class_not_served',
                'field' => null,
            ],
            'missing class' => [
                'body' => ['LinkText' => 'X'],
                'code' => 'class_not_served',
                'field' => null,
            ],
            'owner key' => [
                'body' => ['ClassName' => SiteTreeLink::class, 'LinkText' => 'X', 'OwnerID' => 1],
                'code' => 'field_not_writable',
                'field' => 'OwnerID',
            ],
        ];
    }

    #[DataProvider('provideCreateIsRefused')]
    public function testCreateIsRefused(array $body, string $code, ?string $field): void
    {
        $this->actAs('editor');
        $before = Link::get()->count();
        $response = $this->apiPost('linkfield/links', $body);
        $this->assertApiError($response, 422, $code, $field);
        $this->assertSame($before, Link::get()->count());
    }

    public function testReferencingLinkOwnedByAnotherRecordIsRefused(): void
    {
        $id = $this->createOwnedLink($this->getOwnerPage(), 'Taken');
        $other = Page::create(['Title' => 'Other Page', 'URLSegment' => 'link-other']);
        $other->write();
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$other->ID}", ['FooterLinkID' => $id]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'FooterLinkID');
        $draftOther = Versioned::get_by_stage(Page::class, Versioned::DRAFT)->byID($other->ID);
        $this->assertSame(0, (int) $draftOther->FooterLinkID);
        $this->assertSame($this->ownerPageID, (int) $this->readDraftLink($id)->OwnerID);
    }

    public function testUserWithoutSectionCodeCannotCreateLink(): void
    {
        $this->actAs('none');
        $before = Link::get()->count();
        $response = $this->apiPost('linkfield/links', ['ClassName' => SiteTreeLink::class, 'LinkText' => 'X']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame($before, Link::get()->count());
    }

    private function getOwnerPage(): Page
    {
        return Versioned::get_by_stage(Page::class, Versioned::DRAFT)->byID($this->ownerPageID);
    }

    private function createOwnedLink(Page $owner, string $text): int
    {
        $link = SiteTreeLink::create([
            'LinkText' => $text,
            'PageID' => $this->targetPageID,
            'OwnerID' => $owner->ID,
            'OwnerClass' => Page::class,
            'OwnerRelation' => 'FooterLink',
        ]);
        $link->write();
        $owner->FooterLinkID = $link->ID;
        $owner->write();
        return (int) $link->ID;
    }

    private function readDraftLink(int $id): DataObject
    {
        return Versioned::get_by_stage(Link::class, Versioned::DRAFT)->byID($id);
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function findFields(array $fields, string $name): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === $name) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findFields($field['children'] ?? [], $name));
        }
        return $found;
    }
}
