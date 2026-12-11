<?php

namespace SilverStripe\Admin\Tests\Api;

use BlocksPage;
use DNADesign\Elemental\Models\BaseElement;
use MyBlock;
use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\UserForms\Model\EditableFormField;
use SilverStripe\UserForms\Model\EditableFormField\EditableFormStep;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\UserDefinedForm;
use SilverStripe\Versioned\ChangeSet;
use SilverStripe\Versioned\ChangeSetItem;
use SilverStripe\Versioned\Versioned;
use stdClass;

class ReadsWriteNothingTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        TestAssetStore::reset();
        parent::tearDown();
    }

    public static function provideFormBuildingGetWritesNoRowAndMakesNoStep(): array
    {
        return [
            'the record' => [
                'path' => 'cms/pages/{id}',
            ],
            'the schema' => [
                'path' => 'cms/pages/{id}/schema',
            ],
            'the fields list' => [
                'path' => 'cms/pages/{id}/fields',
            ],
            'the field types' => [
                'path' => 'cms/pages/{id}/fields/types',
            ],
        ];
    }

    #[DataProvider('provideFormBuildingGetWritesNoRowAndMakesNoStep')]
    public function testFormBuildingGetWritesNoRowAndMakesNoStep(string $path): void
    {
        $page = $this->createFormWithOneFieldAndNoStep();
        $this->assertSame(1, $this->draftRows($page)->count());
        $this->assertSame(0, $this->draftSteps($page)->count());
        $this->actAs('admin');
        [$response, $counter] = $this->countedGet(str_replace('{id}', (string) $page->ID, $path));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->unexpectedWrites($counter, $path));
        $this->assertSame(0, $this->draftSteps($page)->count());
        $rows = $this->draftRows($page);
        $this->assertSame(1, $rows->count());
        $this->assertSame(1, (int) $rows->first()->Sort);
    }

    public function testCreatingAFormWritesExactlyOneDraftStep(): void
    {
        $page = UserDefinedForm::create(['Title' => 'Model create', 'URLSegment' => 'model-create']);
        $page->write();
        $steps = $this->draftSteps($page);
        $this->assertSame(1, $steps->count());
        $this->assertSame('First Page', $steps->first()->Title);
        $this->assertSame(1, (int) $steps->first()->Sort);
        $this->assertSame(0, $this->liveSteps($page)->count());
        $this->assertSame(1, $this->draftRows($page)->count());
    }

    public function testSecondWriteOfACreatedFormAddsNoStep(): void
    {
        $page = UserDefinedForm::create(['Title' => 'Model create', 'URLSegment' => 'model-create']);
        $page->write();
        $page->Title = 'Model create 2';
        $page->write();
        $this->assertSame(1, $this->draftSteps($page)->count());
        $this->assertSame(1, $this->draftRows($page)->count());
    }

    public function testPostOfAFormMakesExactlyOneDraftStep(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost('cms/pages', ['ClassName' => UserDefinedForm::class, 'Title' => 'Api form']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $page = UserDefinedForm::get()->byID($body['ID']);
        $this->assertSame(1, $this->draftSteps($page)->count());
        $this->assertSame(0, $this->liveSteps($page)->count());
        $this->assertSame(1, $this->draftRows($page)->count());
    }

    public function testPublishingACreatedFormMakesExactlyOneLiveStep(): void
    {
        $this->actAs('admin');
        $created = $this->decode($this->apiPost('cms/pages', ['ClassName' => UserDefinedForm::class, 'Title' => 'Publish form']));
        $id = $created['ID'];
        $response = $this->apiPost("cms/pages/{$id}:publish", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $page = UserDefinedForm::get()->byID($id);
        $live = $this->liveSteps($page);
        $draft = $this->draftSteps($page);
        $this->assertSame(1, $live->count());
        $this->assertSame(1, $draft->count());
        $this->assertSame($draft->first()->ID, $live->first()->ID);
    }

    public function testRequireDefaultRecordsBackfillsAFormWithNoStepOnce(): void
    {
        $page = $this->createFormWithOneFieldAndNoStep();
        $textFieldID = $this->draftRows($page)->first()->ID;
        UserDefinedForm::singleton()->requireDefaultRecords();
        $steps = $this->draftSteps($page);
        $this->assertSame(1, $steps->count());
        $this->assertSame(1, (int) $steps->first()->Sort);
        $this->assertSame('First Page', $steps->first()->Title);
        $this->assertSame(2, (int) EditableFormField::get()->byID($textFieldID)->Sort);
        $this->assertSame(2, $this->draftRows($page)->count());
        UserDefinedForm::singleton()->requireDefaultRecords();
        $this->assertSame(1, $this->draftSteps($page)->count());
        $this->assertSame(2, $this->draftRows($page)->count());
        $this->assertSame(2, (int) EditableFormField::get()->byID($textFieldID)->Sort);
    }

    public function testItemsOfAnOpenSetWithDriftListsComputedBlockAndWritesNothing(): void
    {
        [$set, , $block, $explicitID] = $this->createSetWithDrift();
        $storedCount = ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->count();
        $lastSynced = ChangeSet::get()->byID($set->ID)->LastSynced;
        DBDatetime::set_mock_now('2031-01-01 00:00:00');
        $this->logInWithPermission($this->pagePermissions());
        [$response, $counter] = $this->countedGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->unexpectedWrites($counter, 'items of a set with drift'));
        $this->assertFalse($body['meta']['synced'] ?? null);
        $matching = array_values(array_filter(
            $body['items'] ?? [],
            fn (array $item) => ($item['object']['id'] ?? null) === $block->ID
                && ($item['object']['className'] ?? null) === BaseElement::class
        ));
        $this->assertCount(1, $matching);
        $computed = $matching[0];
        $this->assertTrue(array_key_exists('ID', $computed));
        $this->assertNull($computed['ID']);
        $this->assertSame('implicitly', $computed['Added']);
        $this->assertSame('Drift block', $computed['Title']);
        $this->assertSame('created', $computed['ChangeType']);
        $this->assertSame([$explicitID], $computed['referencedBy']);
        $keys = array_keys($computed);
        sort($keys);
        $this->assertSame(['Added', 'ChangeType', 'ID', 'Title', 'object', 'referencedBy'], $keys);
        $this->assertSame(3, $body['total'] ?? null);
        $this->assertCount(3, $body['items']);
        $ids = array_column($body['items'], 'ID');
        $stored = array_values(array_filter($ids, fn ($id) => $id !== null));
        $sorted = $stored;
        sort($sorted);
        $this->assertSame($sorted, $stored);
        $this->assertSame($stored, array_slice($ids, 0, count($stored)));
        $this->assertNull($ids[count($ids) - 1]);
        $this->assertSame($storedCount, ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->count());
        $this->assertSame($lastSynced, ChangeSet::get()->byID($set->ID)->LastSynced);
    }

    public function testAddItemAfterDriftStoresTheComputedItem(): void
    {
        [$set, , $block] = $this->createSetWithDrift();
        $this->logInWithPermission('ADMIN');
        $second = Page::create(['Title' => 'Second page', 'URLSegment' => 'second-page']);
        $second->write();
        $this->logInWithPermission($this->pagePermissions());
        $add = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/pages', 'id' => $second->ID]);
        $list = $this->apiGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($list);
        $this->assertSame(200, $add->getStatusCode());
        $matching = array_values(array_filter(
            $body['items'] ?? [],
            fn (array $item) => ($item['object']['id'] ?? null) === $block->ID
                && ($item['object']['className'] ?? null) === BaseElement::class
        ));
        $this->assertCount(1, $matching);
        $storedID = ChangeSetItem::get()->filter(['ChangeSetID' => $set->ID, 'ObjectID' => $block->ID])->first()->ID;
        $this->assertIsInt($matching[0]['ID']);
        $this->assertGreaterThan(0, $matching[0]['ID']);
        $this->assertSame((int) $storedID, $matching[0]['ID']);
        $this->assertTrue($body['meta']['synced'] ?? null);
        $this->assertSame(4, $body['total'] ?? null);
    }

    public function testDuplicatingAFormCopiesExactlyOneStep(): void
    {
        $page = $this->createFormWithOneFieldAndNoStep();
        UserDefinedForm::singleton()->requireDefaultRecords();
        $copy = UserDefinedForm::get()->byID($page->ID)->duplicate();
        $this->assertNotEquals($page->ID, $copy->ID);
        $this->assertSame(1, $this->draftSteps($copy)->count());
        $this->assertSame(2, $this->draftRows($copy)->count());
    }

    public function testStaleStoredImplicitItemIsLeftOutOfTheItems(): void
    {
        [$set, , $block] = $this->createSetWithDrift();
        $this->logInWithPermission('ADMIN');
        ChangeSet::get()->byID($set->ID)->sync();
        $block->delete();
        $this->logInWithPermission($this->pagePermissions());
        [$response, $counter] = $this->countedGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($response);
        $this->assertSame([], $this->unexpectedWrites($counter, 'items with a stale stored implicit item'));
        $this->assertFalse($body['meta']['synced'] ?? null);
        $this->assertNotContains($block->ID, array_map('intval', array_filter(
            $body['items'] ?? [],
            fn (array $item) => ($item['object']['className'] ?? null) === BaseElement::class
        ) ? array_column(array_column($body['items'], 'object'), 'id') : []));
        $this->assertSame(2, $body['total'] ?? null);
    }

    public function testItemsOfAPublishedSetWriteNothingAndAreSynced(): void
    {
        $this->logInWithPermission('ADMIN');
        $set = ChangeSet::create(['Name' => 'Done']);
        $set->write();
        $page = Page::create(['Title' => 'Published page', 'URLSegment' => 'published-page']);
        $page->write();
        $set->addObject($page);
        $set->publish();
        $set = ChangeSet::get()->byID($set->ID);
        $this->assertSame('published', $set->State);
        $this->logInWithPermission($this->pagePermissions());
        [$response, $counter] = $this->countedGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->unexpectedWrites($counter, 'items of a published set'));
        $this->assertTrue($body['meta']['synced'] ?? null);
        $this->assertSame(1, $body['total'] ?? null);
        $storedID = ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->first()->ID;
        $this->assertIsInt($body['items'][0]['ID'] ?? null);
        $this->assertSame((int) $storedID, $body['items'][0]['ID']);
        $this->assertSame('explicitly', $body['items'][0]['Added'] ?? null);
    }

    public function testPublishAfterDriftStillPublishesTheBlock(): void
    {
        [$set, , $block] = $this->createSetWithDrift();
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:publish", new stdClass());
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['State'] ?? null);
        $this->assertNotNull(Versioned::get_by_stage(MyBlock::class, Versioned::LIVE)->byID($block->ID));
        $this->assertSame(1, ChangeSetItem::get()->filter(['ChangeSetID' => $set->ID, 'ObjectID' => $block->ID])->count());
    }

    public static function provideGetOfPlainPagesWritesNothing(): array
    {
        return [
            'the list' => [
                'path' => 'cms/pages',
                'query' => ['limit' => 50],
            ],
            'one record' => [
                'path' => 'cms/pages/{id}',
                'query' => [],
            ],
            'the schema of one record' => [
                'path' => 'cms/pages/{id}/schema',
                'query' => [],
            ],
        ];
    }

    #[DataProvider('provideGetOfPlainPagesWritesNothing')]
    public function testGetOfPlainPagesWritesNothing(string $path, array $query): void
    {
        $this->logInWithPermission('ADMIN');
        $first = null;
        foreach (['Plain one', 'Plain two', 'Plain three'] as $title) {
            $page = Page::create(['Title' => $title]);
            $page->write();
            $first ??= $page;
        }
        $first->publishRecursive();
        $this->actAs('admin');
        [$response, $counter] = $this->countedGet(str_replace('{id}', (string) $first->ID, $path), $query);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->unexpectedWrites($counter, $path));
    }

    public function testGetOfABlocksPageWritesNothing(): void
    {
        $page = $this->createBlocksPage();
        $this->actAs('admin');
        [$record, $recordCounter] = $this->countedGet("cms/pages/{$page->ID}");
        [$schema, $schemaCounter] = $this->countedGet("cms/pages/{$page->ID}/schema");
        $this->assertSame(200, $record->getStatusCode());
        $this->assertSame(200, $schema->getStatusCode());
        $this->assertSame([], $this->unexpectedWrites($recordCounter, 'blocks page record'));
        $this->assertSame([], $this->unexpectedWrites($schemaCounter, 'blocks page schema'));
    }

    public function testGetOfABlocksPageWithStaleOwnerClassWritesOnlyTheArea(): void
    {
        $page = $this->createBlocksPage();
        DB::prepared_query('UPDATE "ElementalArea" SET "OwnerClassName" = ? WHERE "ID" = ?', ['', $page->ElementalAreaID]);
        $this->actAs('admin');
        [$record, $recordCounter] = $this->countedGet("cms/pages/{$page->ID}");
        [$schema, $schemaCounter] = $this->countedGet("cms/pages/{$page->ID}/schema");
        $this->assertSame(200, $record->getStatusCode());
        $this->assertSame(200, $schema->getStatusCode());
        $writes = array_merge(
            $this->unexpectedWrites($recordCounter, 'stale owner record'),
            $this->unexpectedWrites($schemaCounter, 'stale owner schema')
        );
        foreach ($writes as $sql) {
            $this->assertMatchesRegularExpression('/^\s*(UPDATE\s+"ElementalArea"|INSERT\s+INTO\s+"ElementalArea_Versions")/i', $sql);
        }
    }

    public function testGetOfTheFilesListWritesNoRow(): void
    {
        TestAssetStore::activate('ReadsWriteNothingTest');
        $this->logInWithPermission('ADMIN');
        $folder = Folder::find_or_make('ReadsFolder');
        $image = Image::create();
        $image->ParentID = $folder->ID;
        $image->Title = 'Reads image';
        $image->setFromLocalFile(
            BASE_PATH . '/vendor/silverstripe/assets/tests/php/ImageTest/test-image.png',
            'ReadsFolder/reads-image.png'
        );
        $image->write();
        $this->actAs('admin');
        [$response, $counter] = $this->countedGet('assets/files', ['filter' => ['ParentID' => $folder->ID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertIsString($body['items'][0]['meta']['thumbnail'] ?? null);
        $this->assertNotSame('', $body['items'][0]['meta']['thumbnail']);
        $this->assertSame([], $this->unexpectedWrites($counter, 'files list'));
    }

    private function pagePermissions(): array
    {
        return ['CMS_ACCESS_CampaignAdmin', 'CMS_ACCESS_CMSMain', 'SITETREE_EDIT_ALL'];
    }

    /** @return array{0: HTTPResponse, 1: QueryCounter} */
    private function countedGet(string $path, array $query = []): array
    {
        $counter = new QueryCounter();
        $counter->start();
        try {
            $response = $this->apiGet($path, $query);
        } finally {
            $counter->stop();
        }
        return [$response, $counter];
    }

    /** @return string[] */
    private function unexpectedWrites(QueryCounter $counter, string $label): array
    {
        $writes = array_values(array_filter(
            $counter->getWrites(),
            fn (string $sql) => !preg_match('/"LoginSession"/', $sql)
        ));
        foreach ($writes as $sql) {
            fwrite(STDERR, "\n[reads-write-nothing] {$label}: {$sql}\n");
        }
        return $writes;
    }

    private function createFormWithOneFieldAndNoStep(): UserDefinedForm
    {
        $this->logInWithPermission('ADMIN');
        $page = UserDefinedForm::create(['Title' => 'No step form', 'URLSegment' => 'no-step-form']);
        $page->write();
        foreach ($page->Fields() as $row) {
            $row->delete();
        }
        $page->Fields()->add(EditableTextField::create(['Title' => 'Email', 'Name' => 'EmailField', 'Sort' => 1]));
        $this->logOut();
        return $page;
    }

    private function draftRows(UserDefinedForm $page)
    {
        return Versioned::get_by_stage(EditableFormField::class, Versioned::DRAFT)
            ->filter(['ParentID' => $page->ID, 'ParentClass' => UserDefinedForm::class]);
    }

    private function draftSteps(UserDefinedForm $page)
    {
        return Versioned::get_by_stage(EditableFormStep::class, Versioned::DRAFT)
            ->filter(['ParentID' => $page->ID, 'ParentClass' => UserDefinedForm::class]);
    }

    private function liveSteps(UserDefinedForm $page)
    {
        return Versioned::get_by_stage(EditableFormStep::class, Versioned::LIVE)
            ->filter(['ParentID' => $page->ID, 'ParentClass' => UserDefinedForm::class]);
    }

    private function createBlocksPage(): BlocksPage
    {
        $this->logInWithPermission('ADMIN');
        $page = BlocksPage::create(['Title' => 'Guard blocks', 'URLSegment' => 'guard-blocks']);
        $page->write();
        MyBlock::create(['Title' => 'Guard block', 'ParentID' => $page->ElementalAreaID])->write();
        $this->logOut();
        return $page;
    }

    /** @return array{0: ChangeSet, 1: BlocksPage, 2: MyBlock, 3: int} */
    private function createSetWithDrift(): array
    {
        $this->logInWithPermission('ADMIN');
        $set = ChangeSet::create(['Name' => 'Drift']);
        $set->write();
        $page = BlocksPage::create(['Title' => 'Drift page', 'URLSegment' => 'drift-page']);
        $page->write();
        $this->assertGreaterThan(0, $page->ElementalAreaID);
        $set->addObject($page);
        $explicitID = (int) ChangeSetItem::get()->filter(['ChangeSetID' => $set->ID, 'ObjectID' => $page->ID])->first()->ID;
        $block = MyBlock::create(['Title' => 'Drift block', 'ParentID' => $page->ElementalAreaID]);
        $block->write();
        $this->logOut();
        return [$set, $page, $block, $explicitID];
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
