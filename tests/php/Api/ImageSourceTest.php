<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\CMS\Model\VirtualPage;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Versioned\Versioned;

class ImageSourceTest extends PageApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        $this->excludeTestOnlySubclasses(File::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function fixtureFile(string $name): string
    {
        return dirname(__DIR__, 5) . '/silverstripe/asset-admin/tests/php/Forms/fixtures/' . $name;
    }

    private function createImage(string $name = 'photo.png'): Image
    {
        $folder = Folder::find_or_make('Images');
        $image = Image::create(['ParentID' => $folder->ID, 'Title' => $name]);
        $image->setFromLocalFile($this->fixtureFile('testimage.png'), 'Images/' . $name);
        $image->write();
        return $image;
    }

    private function addressOf(int $id, string $stage = Versioned::DRAFT): string
    {
        return Versioned::get_by_stage(File::class, $stage)->byID($id)->getURL(false);
    }

    private function createImagePage(?string $content, string $title = 'Home'): SiteTree
    {
        return $this->createPage($title, 0, \Page::class, ['Content' => $content]);
    }

    // A write of a page normalises its HTML, so this puts the bytes in the row directly
    private function createPageStoring(?string $content): SiteTree
    {
        $page = $this->createPage('Home');
        $table = DataObject::getSchema()->tableName(SiteTree::class);
        DB::prepared_query("UPDATE \"$table\" SET \"Content\" = ? WHERE \"ID\" = ?", [$content, $page->ID]);
        return $page;
    }

    // A file moves on disk only when it is written on the draft stage
    private function moveToOtherFolder(Image $image): void
    {
        Versioned::withVersionedMode(function () use ($image) {
            Versioned::set_stage(Versioned::DRAFT);
            $image->ParentID = Folder::find_or_make('Other')->ID;
            $image->write();
        });
    }

    private function imageHtml(int $id, string $src = '/old.png'): string
    {
        return '<p>[image src="' . $src . '" id="' . $id . '"]</p>';
    }

    private function readRecord(SiteTree $page, string $query = ''): array
    {
        $response = $this->send('GET', $this->pageUrl($page) . $query);
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function readSchema(SiteTree $page): array
    {
        $response = $this->send('GET', $this->pageUrl($page, '/schema'), null, 'form-schema');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function contentState(array $answer): array
    {
        $entries = array_values(array_filter(
            $answer['state']['fields'],
            fn (array $entry) => $entry['name'] === 'Content' && !str_ends_with($entry['id'], '_Group')
        ));
        $this->assertCount(1, $entries);
        return $entries[0];
    }

    public static function provideChangedFileGivesItsPresentAddress(): array
    {
        return [
            'moved' => [
                'change' => 'moved',
            ],
            'published' => [
                'change' => 'published',
            ],
            'replaced' => [
                'change' => 'replaced',
            ],
        ];
    }

    #[DataProvider('provideChangedFileGivesItsPresentAddress')]
    public function testChangedFileGivesItsPresentAddress(string $change): void
    {
        $image = $this->createImage();
        $id = $image->ID;
        $old = $this->addressOf($id);
        $html = '<p>A [image src="' . $old . '" id="' . $id . '" width="10"] b</p>';
        $page = $this->createImagePage($html);
        if ($change === 'moved') {
            $this->moveToOtherFolder($image);
        } elseif ($change === 'published') {
            $image->publishSingle();
        } else {
            $image->setFromLocalFile($this->fixtureFile('largeimage.png'), 'Images/photo.png');
            $image->write();
        }
        $this->actAs('administrator');
        $record = $this->readRecord($page);
        $schema = $this->readSchema($page);
        $this->assertNotSame($old, $this->addressOf($id));
        $expected = '<p>A [image src="' . $this->addressOf($id) . '" id="' . $id . '" width="10"] b</p>';
        $this->assertSame($expected, $record['Content']);
        $this->assertSame($expected, $this->contentState($schema)['value']);
        $this->assertSame($html, $this->storedDraft($page->ID)->Content);
    }

    public function testPatchOfAnotherFieldAnswersThePresentAddressAndKeepsTheStoredOne(): void
    {
        $id = $this->createImage()->ID;
        $page = $this->createImagePage($this->imageHtml($id));
        $this->actAs('administrator');
        $record = $this->readRecord($page);
        $schema = $this->readSchema($page);
        $response = $this->send('PATCH', $this->pageUrl($page), ['Title' => 'New title']);
        $this->assertStatus(200, $response);
        $expected = $this->imageHtml($id, $this->addressOf($id));
        $this->assertSame($expected, $record['Content']);
        $this->assertSame($expected, $this->contentState($schema)['value']);
        $this->assertSame($expected, $this->decode($response)['Content']);
        $this->assertSame('New title', $this->storedDraft($page->ID)->Title);
        $this->assertSame($this->imageHtml($id), $this->storedDraft($page->ID)->Content);
    }

    public function testPatchOfTheHtmlStoresTheCodeAsSentAndAnswersThePresentAddress(): void
    {
        $id = $this->createImage()->ID;
        $page = $this->createPage('Home');
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => $this->imageHtml($id)]);
        $this->assertStatus(200, $response);
        $written = $this->decode($response);
        $record = $this->readRecord($page);
        $expected = $this->imageHtml($id, $this->addressOf($id));
        $this->assertSame($expected, $written['Content']);
        $this->assertSame($expected, $record['Content']);
        $this->assertSame($written['meta']['etag'], $record['meta']['etag']);
        $this->assertSame($this->imageHtml($id), $this->storedDraft($page->ID)->Content);
    }

    public static function provideOnlyTheValueOfSrcChanges(): array
    {
        return [
            'no src' => [
                'html' => '<p>[image id="{id}"]</p>',
                'expected' => '<p>[image src="{src}" id="{id}"]</p>',
            ],
            'no src, commas' => [
                'html' => '<p>[image,id="{id}"]</p>',
                'expected' => '<p>[image src="{src}",id="{id}"]</p>',
            ],
            'empty src' => [
                'html' => '<p>[image src="" id="{id}"]</p>',
                'expected' => '<p>[image src="{src}" id="{id}"]</p>',
            ],
            'single quotes' => [
                'html' => '<p>[image id=\'{id}\' src=\'/old.png\' alt=\'say "hi"\']</p>',
                'expected' => '<p>[image id=\'{id}\' src=\'{src}\' alt=\'say "hi"\']</p>',
            ],
            'no quotes' => [
                'html' => '<p>[image src=old id={id}]</p>',
                'expected' => '<p>[image src="{src}" id={id}]</p>',
            ],
            'commas' => [
                'html' => '<p>[image,src="/old.png",id="{id}"]</p>',
                'expected' => '<p>[image,src="{src}",id="{id}"]</p>',
            ],
            'unknown attribute whose name ends in src' => [
                'html' => '<p>[image data-src="/old.png" id="{id}" src="/old.png"]</p>',
                'expected' => '<p>[image data-src="/old.png" id="{id}" src="{src}"]</p>',
            ],
            'title that holds a src' => [
                'html' => '<p>[image title=\'src="/old.png"\' id="{id}" src="/old.png"]</p>',
                'expected' => '<p>[image title=\'src="/old.png"\' id="{id}" src="{src}"]</p>',
            ],
            'dollar signs and entities' => [
                'html' => '<p>[image src="/old.png" id="{id}" title="$1 &amp; $&amp;"]</p>',
                'expected' => '<p>[image src="{src}" id="{id}" title="$1 &amp; $&amp;"]</p>',
            ],
            'two codes of one file' => [
                'html' => '<p>[image src="/old.png" id="{id}"]</p><p>x</p><p>[image src="/older.png" id="{id}" width="5"]</p>',
                'expected' => '<p>[image src="{src}" id="{id}"]</p><p>x</p><p>[image src="{src}" id="{id}" width="5"]</p>',
            ],
            'code beside one whose file is gone' => [
                'html' => '<p>[image src="/old.png" id="{gone}"] [image src="/old.png" id="{id}"]</p>',
                'expected' => '<p>[image src="/old.png" id="{gone}"] [image src="{src}" id="{id}"]</p>',
            ],
            'HTML beside it that a DOM would rewrite' => [
                'html' => '<P class=\'a\'>a&nbsp;b<br/>[image src="/old.png" id="{id}"]</P><!-- c -->',
                'expected' => '<P class=\'a\'>a&nbsp;b<br/>[image src="{src}" id="{id}"]</P><!-- c -->',
            ],
            'text after a code that looks like a src' => [
                'html' => '<p>[image src="/old.png" id="{id}"]width=10 src=foo</p><p>next</p>',
                'expected' => '<p>[image src="{src}" id="{id}"]width=10 src=foo</p><p>next</p>',
            ],
            'text after a code that looks like an id' => [
                'html' => '<p>[image src="/old.png" id="{id}"]a=1 id=9 b</p>',
                'expected' => '<p>[image src="{src}" id="{id}"]a=1 id=9 b</p>',
            ],
        ];
    }

    #[DataProvider('provideOnlyTheValueOfSrcChanges')]
    public function testOnlyTheValueOfSrcChanges(string $html, string $expected): void
    {
        $id = $this->createImage()->ID;
        $goneImage = $this->createImage('gone.png');
        $gone = $goneImage->ID;
        $goneImage->delete();
        $replacements = ['{id}' => $id, '{gone}' => $gone, '{src}' => $this->addressOf($id)];
        $html = strtr($html, $replacements);
        $page = $this->createPageStoring($html);
        $this->actAs('administrator');
        $record = $this->readRecord($page);
        $this->assertSame($html, $this->storedDraft($page->ID)->Content);
        $this->assertSame(strtr($expected, $replacements), $record['Content']);
    }

    public static function provideValueWithNoAddressToGiveIsTheStoredValue(): array
    {
        return [
            'no code' => [
                'html' => '<P class=\'a\'>A &amp; B&nbsp;<br/>[5] &quot;x&quot; $1</P><!-- c -->',
            ],
            'other codes' => [
                'html' => '<p><a href="[sitetree_link,id=0]">x</a></p>[embed url="/u" id="{id}" src="/old.png"]/u[/embed]',
            ],
            'longer name' => [
                'html' => '<p>[imagex src="/old.png" id="{id}"]</p>',
            ],
            'deleted file' => [
                'html' => '<p>[image src="/old.png" id=\'{gone}\']</p>',
            ],
            'deleted file, no src' => [
                'html' => '<p>[image id="{gone}"]</p>',
            ],
            'file with no stored file' => [
                'html' => '<p>[image src="/old.png" id="{empty}"]</p>',
            ],
            'no id' => [
                'html' => '<p>[image src="/old.png"]</p>',
            ],
            'id that is no number' => [
                'html' => '<p>[image src="/old.png" id="abc"]</p>',
            ],
            'escaped code' => [
                'html' => '<p>[[image src="/old.png" id="{id}"]]</p>',
            ],
            'code in an attribute' => [
                'html' => '<p title=\'[image src="/old.png" id="{id}"]\'>x</p>',
            ],
            'broken code' => [
                'html' => '<p>[image src="/old.png" id="{id}" alt="a " b"]</p>',
            ],
            'null' => [
                'html' => null,
            ],
        ];
    }

    #[DataProvider('provideValueWithNoAddressToGiveIsTheStoredValue')]
    public function testValueWithNoAddressToGiveIsTheStoredValue(?string $html): void
    {
        $id = $this->createImage()->ID;
        $goneImage = $this->createImage('gone.png');
        $gone = $goneImage->ID;
        $goneImage->delete();
        $empty = Image::create(['Title' => 'Empty']);
        $empty->write();
        if ($html !== null) {
            $html = strtr($html, ['{id}' => $id, '{gone}' => $gone, '{empty}' => $empty->ID]);
        }
        $page = $this->createPageStoring($html);
        $stored = $this->storedDraft($page->ID)->Content;
        $this->actAs('administrator');
        $record = $this->readRecord($page);
        $schema = $this->readSchema($page);
        $this->assertSame($html, $stored);
        $this->assertSame($stored, $record['Content']);
        $this->assertSame($stored, $this->contentState($schema)['value']);
    }

    public function testPublishOfTheImageChangesTheAddressAndNotTheToken(): void
    {
        $image = $this->createImage();
        $id = $image->ID;
        $page = $this->createImagePage($this->imageHtml($id));
        $this->actAs('administrator');
        $draftAddress = $this->addressOf($id);
        $firstRecord = $this->readRecord($page);
        $firstSchema = $this->readSchema($page);
        $image->publishSingle();
        $publishedAddress = $this->addressOf($id);
        $secondRecord = $this->readRecord($page);
        $secondSchema = $this->readSchema($page);
        $this->assertNotSame($draftAddress, $publishedAddress);
        $this->assertSame($this->imageHtml($id, $draftAddress), $firstRecord['Content']);
        $this->assertSame($this->imageHtml($id, $draftAddress), $this->contentState($firstSchema)['value']);
        $this->assertSame($this->imageHtml($id, $publishedAddress), $secondRecord['Content']);
        $this->assertSame($this->imageHtml($id, $publishedAddress), $this->contentState($secondSchema)['value']);
        $this->assertIsString($firstSchema['etag']);
        $this->assertSame($firstSchema['etag'], $firstRecord['meta']['etag']);
        $this->assertSame($firstSchema['etag'], $secondRecord['meta']['etag']);
        $this->assertSame($firstSchema['etag'], $secondSchema['etag']);
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest(
            'PATCH',
            $this->pageUrl($page),
            'record',
            ['Title' => 'New title'],
            ['X-SecurityID' => 'jig-token', 'If-Match' => $firstSchema['etag']]
        );
        $this->assertStatus(200, $response);
        $this->assertSame('New title', $this->storedDraft($page->ID)->Title);
    }

    public static function provideChangeOfTheContentByAnotherUserIsAConflict(): array
    {
        return [
            'text added' => [
                'content' => '<p>x [image src="/old.png" id="{id}"]</p>',
            ],
            'only the stored src differs' => [
                'content' => '<p>[image src="/new.png" id="{id}"]</p>',
            ],
        ];
    }

    #[DataProvider('provideChangeOfTheContentByAnotherUserIsAConflict')]
    public function testChangeOfTheContentByAnotherUserIsAConflict(string $content): void
    {
        $id = $this->createImage()->ID;
        $page = $this->createImagePage($this->imageHtml($id));
        $this->actAs('administrator');
        $etag = $this->readSchema($page)['etag'];
        $page->Content = strtr($content, ['{id}' => $id]);
        $page->write();
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest(
            'PATCH',
            $this->pageUrl($page),
            'record',
            ['Title' => 'New title'],
            ['X-SecurityID' => 'jig-token', 'If-Match' => $etag]
        );
        $this->assertSingleError(412, 'edit_conflict', $response);
        $this->assertNotSame('New title', $this->storedDraft($page->ID)->Title);
    }

    public function testReadOfTheLiveStageGivesTheAddressOfTheLiveFile(): void
    {
        $image = $this->createImage();
        $id = $image->ID;
        $image->publishSingle();
        $page = $this->createImagePage($this->imageHtml($id));
        $page->publishRecursive();
        $this->moveToOtherFolder($image);
        $this->actAs('administrator');
        $draft = $this->readRecord($page);
        $live = $this->readRecord($page, '?stage=Live');
        $draftAddress = $this->addressOf($id, Versioned::DRAFT);
        $liveAddress = $this->addressOf($id, Versioned::LIVE);
        $this->assertNotSame($draftAddress, $liveAddress);
        $this->assertSame($this->imageHtml($id, $draftAddress), $draft['Content']);
        $this->assertSame($this->imageHtml($id, $liveAddress), $live['Content']);
    }

    public function testUserWhoMayNotEditReadsThePresentAddress(): void
    {
        $id = $this->createImage()->ID;
        $page = $this->createImagePage($this->imageHtml($id));
        $this->setSiteConfig('Anyone', 'OnlyTheseUsers');
        $this->actAs('viewer');
        $record = $this->readRecord($page);
        $schema = $this->readSchema($page);
        $expected = $this->imageHtml($id, $this->addressOf($id));
        $this->assertFalse($record['meta']['can']['edit']);
        $this->assertSame($expected, $record['Content']);
        $this->assertSame(['html' => $expected], $this->contentState($schema)['value']);
        $this->assertSame($schema['etag'], $record['meta']['etag']);
    }

    public function testReadOnlyFieldOfTheModelKeepsTheStoredValueInTheRecord(): void
    {
        $id = $this->createImage()->ID;
        $source = $this->createImagePage($this->imageHtml($id), 'Source');
        $page = $this->createPage('Copy', 0, VirtualPage::class, ['CopyContentFromID' => $source->ID]);
        $this->actAs('administrator');
        $record = $this->readRecord($page);
        $schema = $this->readSchema($page);
        $this->assertSame($this->imageHtml($id), $record['Content']);
        $this->assertSame(['html'], array_keys($this->contentState($schema)['value']));
        $this->assertSame($schema['etag'], $record['meta']['etag']);
    }

    public function testTwoCodesOfOneFileCostNoMoreQueriesThanOne(): void
    {
        $warmUpID = $this->createImage('one.png')->ID;
        $singleID = $this->createImage('two.png')->ID;
        $repeatedID = $this->createImage('three.png')->ID;
        $warmUp = $this->createImagePage($this->imageHtml($warmUpID), 'Warm up');
        $single = $this->createImagePage($this->imageHtml($singleID), 'Single');
        $repeated = $this->createImagePage(str_repeat($this->imageHtml($repeatedID), 3), 'Repeated');
        $this->actAs('administrator');
        $responses = [];
        foreach ([$warmUp, $single, $repeated] as $page) {
            $response = $this->send('GET', $this->pageUrl($page));
            $this->assertStatus(200, $response);
            $responses[] = $response;
        }
        $this->assertSame($this->queryCountOf($responses[1]), $this->queryCountOf($responses[2]));
    }
}
