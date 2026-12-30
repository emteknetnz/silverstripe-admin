<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;

class CreateBelowParentTest extends PageApiTestCase
{
    private const FOLDERS = 'admin/api/assets/files';

    private const MEMBERS_SCHEMA = 'admin/api/framework/members/new/schema';

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        $this->excludeTestOnlySubclasses(File::class, Member::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function closeRoot(): void
    {
        $this->setSiteConfig('Anyone', 'LoggedInUsers', ['CanCreateTopLevelType' => 'OnlyTheseUsers']);
    }

    private function createOpenFolder(): Folder
    {
        $folder = Folder::find_or_make('Open');
        $folder->CanEditType = 'LoggedInUsers';
        $folder->write();
        return $folder;
    }

    private function pageSchemaUrl(int|string|null $parent = null): string
    {
        $url = PageApiTestCase::ROOT . '/new/schema?context[class]=Page';
        return $parent === null ? $url : $url . '&context[parent]=' . $parent;
    }

    private function folderSchemaUrl(int $parentID): string
    {
        return CreateBelowParentTest::FOLDERS . '/new/schema?context[class]=' . rawurlencode(Folder::class)
            . '&context[parent]=' . $parentID;
    }

    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    private function formParent(array $answer): int
    {
        $fields = array_column($this->walkFields($answer['schema']['fields']), null, 'name');
        return $fields['URLSegment']['data']['helper']['parent'];
    }

    private function lostCount(): int
    {
        return $this->draftPages()->filter('Title', 'Lost')->count();
    }

    public function testEditorCreatesPageBelowAPageWhenTheRootIsClosed(): void
    {
        $this->closeRoot();
        $parent = $this->createPublishedPage('Parent');
        $this->actAs('editor');
        $response = $this->send(
            'POST',
            $this->pageUrl($parent, '/children'),
            ['ClassName' => 'Page', 'Title' => 'Child']
        );
        $this->assertStatus(201, $response);
        $record = $this->decode($response);
        $this->assertSame('Child', $record['Title']);
        $this->assertSame('Page', $record['meta']['className']);
        $this->assertSame(['Child'], $this->childTitles($parent->ID));
        $this->assertNull($this->storedLive($record['ID']));
    }

    public function testEditorIsRefusedAtTheClosedRoot(): void
    {
        $this->closeRoot();
        $parent = $this->createPublishedPage('Parent');
        $this->actAs('editor');
        $count = $this->draftCount();
        $refused = $this->send('POST', PageApiTestCase::ROOT, ['ClassName' => 'Page', 'Title' => 'Root']);
        $this->assertSingleError(403, 'forbidden', $refused);
        $this->assertSame($count, $this->draftCount());
        $record = $this->send('GET', $this->pageUrl($parent));
        $this->assertStatus(200, $record);
        $this->assertTrue($this->decode($record)['meta']['can']['addChildren']);
        $list = $this->send('GET', PageApiTestCase::ROOT, null, 'paged-list');
        $this->assertStatus(200, $list);
        $this->assertFalse($this->decode($list)['can']['create']);
    }

    public function testEditorCreatesFolderBelowAFolderAndIsRefusedAtTheRoot(): void
    {
        $open = $this->createOpenFolder();
        $this->actAs('editor');
        $created = $this->send(
            'POST',
            CreateBelowParentTest::FOLDERS . '/' . $open->ID . '/children',
            ['ClassName' => Folder::class, 'Name' => 'inner'],
            writesLive: true
        );
        $this->assertStatus(201, $created);
        $record = $this->decode($created);
        $this->assertSame(Folder::class, $record['meta']['className']);
        $this->assertSame(['inner'], Folder::get()->filter('ParentID', $open->ID)->column('Name'));
        $refused = $this->send(
            'POST',
            CreateBelowParentTest::FOLDERS,
            ['ClassName' => Folder::class, 'Name' => 'outer']
        );
        $this->assertSingleError(403, 'forbidden', $refused);
        $this->assertSame(0, File::get()->filter('Name', 'outer')->count());
    }

    public function testNewSchemaWithAParentAnswersTheFormBelowIt(): void
    {
        $this->closeRoot();
        $parent = $this->createPublishedPage('Parent');
        $open = $this->createOpenFolder();
        $this->actAs('editor');
        $page = $this->send('GET', $this->pageSchemaUrl($parent->ID), null, 'form-schema');
        $this->assertStatus(200, $page);
        $answer = $this->decode($page);
        $this->assertSame('ApiForm_pages_new', $answer['schema']['name']);
        $this->assertSame((int) $parent->ID, $this->formParent($answer));
        $folder = $this->send('GET', $this->folderSchemaUrl($open->ID), null, 'form-schema');
        $this->assertStatus(200, $folder);
        $this->assertSame('ApiForm_files_new', $this->decode($folder)['schema']['name']);
    }

    public static function provideNewSchemaWithoutAParentIsTheRoot(): array
    {
        return [
            'no parent' => ['parent' => null],
            'parent 0' => ['parent' => 0],
        ];
    }

    #[DataProvider('provideNewSchemaWithoutAParentIsTheRoot')]
    public function testNewSchemaWithoutAParentIsTheRoot(?int $parent): void
    {
        $this->actAs('administrator');
        $response = $this->send('GET', $this->pageSchemaUrl($parent), null, 'form-schema');
        $this->assertStatus(200, $response);
        $this->assertSame(0, $this->formParent($this->decode($response)));
        $this->closeRoot();
        $this->actAs('editor');
        $refused = $this->send('GET', $this->pageSchemaUrl($parent), null, 'form-schema');
        $this->assertSingleError(403, 'forbidden', $refused);
    }

    public static function provideParentThatCannotBeViewedIsNotFound(): array
    {
        return [
            'hidden' => ['isHidden' => true],
            'missing' => ['isHidden' => false],
        ];
    }

    #[DataProvider('provideParentThatCannotBeViewedIsNotFound')]
    public function testParentThatCannotBeViewedIsNotFound(bool $isHidden): void
    {
        $parentID = $isHidden ? $this->createHiddenPage('Hidden')->ID : 999999;
        $this->actAs('editor');
        $schema = $this->send('GET', $this->pageSchemaUrl($parentID), null, 'form-schema');
        $this->assertSingleError(404, 'not_found', $schema);
        $created = $this->send(
            'POST',
            $this->pageUrl($parentID, '/children'),
            ['ClassName' => 'Page', 'Title' => 'Lost']
        );
        $this->assertSingleError(404, 'not_found', $created);
        $this->assertSame(0, $this->lostCount());
    }

    public static function provideMalformedParentIsAnInvalidFilter(): array
    {
        return [
            'letters' => ['query' => 'context[parent]=abc'],
            'negative' => ['query' => 'context[parent]=-1'],
            'decimal' => ['query' => 'context[parent]=1.5'],
            'empty' => ['query' => 'context[parent]='],
            'list' => ['query' => 'context[parent][]=1'],
        ];
    }

    #[DataProvider('provideMalformedParentIsAnInvalidFilter')]
    public function testMalformedParentIsAnInvalidFilter(string $query): void
    {
        $this->actAs('administrator');
        $response = $this->send('GET', $this->pageSchemaUrl() . '&' . $query, null, 'form-schema');
        $this->assertSingleError(400, 'invalid_filter', $response);
    }

    public static function provideParentOfAFlatResourceIsAnInvalidFilter(): array
    {
        return [
            'parent 1' => ['query' => 'context[parent]=1'],
            'parent 0' => ['query' => 'context[parent]=0'],
        ];
    }

    #[DataProvider('provideParentOfAFlatResourceIsAnInvalidFilter')]
    public function testParentOfAFlatResourceIsAnInvalidFilter(string $query): void
    {
        $this->actAs('administrator');
        $response = $this->send('GET', CreateBelowParentTest::MEMBERS_SCHEMA . '?' . $query, null, 'form-schema');
        $this->assertSingleError(400, 'invalid_filter', $response);
        $this->assertStatus(200, $this->send('GET', CreateBelowParentTest::MEMBERS_SCHEMA, null, 'form-schema'));
    }

    public function testParentThatTakesNoChildrenIsRefused(): void
    {
        $parent = $this->createPublishedPage('Parent');
        Config::modify()->set(Page::class, 'allowed_children', 'none');
        $this->actAs('administrator');
        $schema = $this->send('GET', $this->pageSchemaUrl($parent->ID), null, 'form-schema');
        $this->assertSingleError(403, 'forbidden', $schema);
        $created = $this->send(
            'POST',
            $this->pageUrl($parent, '/children'),
            ['ClassName' => 'Page', 'Title' => 'Refused']
        );
        $this->assertSingleError(403, 'forbidden', $created);
        $this->assertSame([], $this->childTitles($parent->ID));
    }

    public function testNewSchemaBelowAParentChecksTheClass(): void
    {
        $this->closeRoot();
        $parent = $this->createPublishedPage('Parent');
        $this->actAs('editor');
        $url = PageApiTestCase::ROOT . '/new/schema?context[parent]=' . $parent->ID;
        $noClass = $this->send('GET', $url, null, 'form-schema');
        $this->assertSingleError(422, 'class_not_served', $noClass, 'ClassName');
        $baseClass = $this->send('GET', $url . '&context[class]=' . rawurlencode(SiteTree::class), null, 'form-schema');
        $this->assertSingleError(422, 'class_not_allowed', $baseClass, 'ClassName');
    }

    public function testUserWithNoSectionPermission(): void
    {
        $parent = $this->createPublishedPage('Parent');
        $this->actAs('no-permissions');
        $body = ['ClassName' => 'Page', 'Title' => 'Lost'];
        $schema = $this->send('GET', $this->pageSchemaUrl($parent->ID), null, 'form-schema');
        $this->assertSingleError(404, 'not_found', $schema);
        $this->assertSingleError(404, 'not_found', $this->send('POST', $this->pageUrl($parent, '/children'), $body));
        $rootSchema = $this->send('GET', $this->pageSchemaUrl(), null, 'form-schema');
        $this->assertSingleError(403, 'forbidden', $rootSchema);
        $this->assertSingleError(403, 'forbidden', $this->send('POST', PageApiTestCase::ROOT, $body));
        $this->assertSame(0, $this->lostCount());
    }

    public function testViewerCreatesNothingBelowAParentThatOthersMayEdit(): void
    {
        $this->closeRoot();
        $parent = $this->createPage('Parent', 0, Page::class, ['CanEditType' => 'OnlyTheseUsers']);
        $this->actAs('editor');
        $parent->EditorGroups()->add(Security::getCurrentUser()->Groups()->first());
        SiteTree::reset();
        $closed = Folder::find_or_make('Closed');
        $this->actAs('viewer');
        $page = $this->send(
            'POST',
            $this->pageUrl($parent, '/children'),
            ['ClassName' => 'Page', 'Title' => 'Refused']
        );
        $this->assertSingleError(403, 'forbidden', $page);
        $pageSchema = $this->send('GET', $this->pageSchemaUrl($parent->ID), null, 'form-schema');
        $this->assertSingleError(403, 'forbidden', $pageSchema);
        $folder = $this->send(
            'POST',
            CreateBelowParentTest::FOLDERS . '/' . $closed->ID . '/children',
            ['ClassName' => Folder::class, 'Name' => 'refused']
        );
        $this->assertSingleError(403, 'forbidden', $folder);
        $folderSchema = $this->send('GET', $this->folderSchemaUrl($closed->ID), null, 'form-schema');
        $this->assertSingleError(403, 'forbidden', $folderSchema);
        $this->assertSame([], $this->childTitles($parent->ID));
        $this->assertSame(0, File::get()->filter('Name', 'refused')->count());
    }
}
