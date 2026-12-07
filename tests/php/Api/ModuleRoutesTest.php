<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\RecordWriter;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\NotesItemHandler;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\NotesListHandler;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\OtherNotesListHandler;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\OtherThingsHandler;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\ThingsHandler;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\WriteHookExtension;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;

class ModuleRoutesTest extends ApiTestCase
{
    private int $pageID = 0;

    private int $hiddenNotesPageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        NotesListHandler::$calls = [];
        OtherNotesListHandler::$calls = [];
        NotesItemHandler::$calls = [];
        ThingsHandler::$calls = [];
        OtherThingsHandler::$calls = [];
        WriteHookExtension::$calls = [];
        WriteHookExtension::$isThrowing = false;
        $page = Page::create(['Title' => 'Old Title', 'URLSegment' => 'module-routes-page']);
        $page->write();
        $this->pageID = $page->ID;
        $hiddenNotesPage = Page::create(['Title' => 'Without Notes', 'URLSegment' => 'module-routes-no-notes']);
        $hiddenNotesPage->write();
        $this->hiddenNotesPageID = $hiddenNotesPage->ID;
    }

    public function testListHandlerAnswersListRoute(): void
    {
        $this->registerStandardSubResources();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/test-notes");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['handler' => 'list', 'recordID' => $this->pageID], $this->decode($response));
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
        $this->assertSame([$this->pageID], NotesListHandler::$calls);
    }

    public function testItemHandlerAnswersItemRoute(): void
    {
        $this->registerStandardSubResources();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/test-notes/abc");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['handler' => 'item', 'recordID' => $this->pageID, 'item' => 'abc'], $this->decode($response));
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
        $this->assertSame(['abc'], NotesItemHandler::$calls);
    }

    public function testNameWithOneRoleAnswersOnlyThatRolesAddress(): void
    {
        $this->registerStandardSubResources();
        $this->actAs('editor');
        $listResponse = $this->apiGet("cms/pages/{$this->pageID}/test-list-only");
        $this->assertSame(200, $listResponse->getStatusCode());
        $this->assertSame(['handler' => 'list', 'recordID' => $this->pageID], $this->decode($listResponse));
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/test-list-only/abc"), 404, 'not_found');
        $itemResponse = $this->apiGet("cms/pages/{$this->pageID}/test-item-only/abc");
        $this->assertSame(200, $itemResponse->getStatusCode());
        $this->assertSame(['handler' => 'item', 'recordID' => $this->pageID, 'item' => 'abc'], $this->decode($itemResponse));
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/test-item-only"), 404, 'not_found');
        $this->assertSame([$this->pageID], NotesListHandler::$calls);
        $this->assertSame(['abc'], NotesItemHandler::$calls);
    }

    public function testHandlerNotApplyingToRecordAnswersNotFound(): void
    {
        $this->registerStandardSubResources();
        $this->actAs('editor');
        $this->assertSame(200, $this->apiGet("cms/pages/{$this->pageID}/test-notes")->getStatusCode());
        $this->assertApiError($this->apiGet("cms/pages/{$this->hiddenNotesPageID}/test-notes"), 404, 'not_found');
        $this->assertApiError($this->apiGet("cms/pages/{$this->hiddenNotesPageID}/test-notes/abc"), 404, 'not_found');
        $this->assertSame([$this->pageID], NotesListHandler::$calls);
        $this->assertSame([], NotesItemHandler::$calls);
    }

    public function testUnregisteredNamesAndLeftoverSegmentsAnswerNotFound(): void
    {
        $this->registerStandardSubResources();
        $this->registerStandardResourceHandler();
        $this->actAs('editor');
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/no-such-thing"), 404, 'not_found');
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/no-such-thing/abc"), 404, 'not_found');
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/test-notes/abc/extra"), 404, 'not_found');
        $this->assertApiError($this->apiGet('test-module/unknown'), 404, 'not_found');
        $this->assertSame([], NotesListHandler::$calls);
        $this->assertSame([], NotesItemHandler::$calls);
        $this->assertSame([], ThingsHandler::$calls);
    }

    public function testRecordIsResolvedBeforeSubResourceHandlerRuns(): void
    {
        $this->registerStandardSubResources();
        $this->actAs('none');
        $this->assertApiError($this->apiGet("cms/pages/{$this->pageID}/test-notes"), 404, 'not_found');
        $this->actAs('editor');
        $this->assertApiError($this->apiGet('cms/pages/999999/test-notes'), 404, 'not_found');
        $this->assertApiError($this->apiGet('cms/pages/999999/test-notes/abc'), 404, 'not_found');
        $this->assertSame([], NotesListHandler::$calls);
        $this->assertSame([], NotesItemHandler::$calls);
    }

    public function testTwoEntriesFillingOneRoleThrow(): void
    {
        Config::modify()->merge(ApiController::class, 'sub_resources', [
            ['name' => 'test-notes', 'list' => NotesListHandler::class],
            ['name' => 'test-notes', 'list' => OtherNotesListHandler::class],
        ]);
        $this->actAs('editor');
        $message = $this->getLogicExceptionMessage(fn () => $this->apiGet("cms/pages/{$this->pageID}/test-notes"));
        $this->assertStringContainsString(NotesListHandler::class, $message);
        $this->assertStringContainsString(OtherNotesListHandler::class, $message);
    }

    public static function provideReservedNameThrows(): array
    {
        return [
            'schema' => ['name' => 'schema'],
            'children' => ['name' => 'children'],
            'new' => ['name' => 'new'],
            'types' => ['name' => 'types'],
            'archive' => ['name' => 'archive'],
        ];
    }

    #[DataProvider('provideReservedNameThrows')]
    public function testReservedNameThrows(string $name): void
    {
        Config::modify()->merge(ApiController::class, 'sub_resources', [
            ['name' => $name, 'list' => NotesListHandler::class],
        ]);
        $this->actAs('editor');
        $message = $this->getLogicExceptionMessage(fn () => $this->apiGet("cms/pages/{$this->pageID}/no-such-thing"));
        $this->assertStringContainsString(NotesListHandler::class, $message);
    }

    public static function provideResourceHandlerReceivesRestAndMethod(): array
    {
        return [
            'list' => ['method' => 'GET', 'path' => 'test-module/things', 'rest' => ''],
            'nested path' => ['method' => 'GET', 'path' => 'test-module/things/abc/rows', 'rest' => 'abc/rows'],
            'export suffix' => ['method' => 'GET', 'path' => 'test-module/things/abc:export', 'rest' => 'abc:export'],
            'numeric id' => ['method' => 'GET', 'path' => 'test-module/things/17', 'rest' => '17'],
            'id and schema' => ['method' => 'GET', 'path' => 'test-module/things/5/schema', 'rest' => '5/schema'],
            'new and schema' => ['method' => 'GET', 'path' => 'test-module/things/new/schema', 'rest' => 'new/schema'],
            'collection action' => ['method' => 'POST', 'path' => 'test-module/things:export', 'rest' => ':export'],
            'post export' => ['method' => 'POST', 'path' => 'test-module/things/abc:export', 'rest' => 'abc:export'],
            'patch' => ['method' => 'PATCH', 'path' => 'test-module/things/17', 'rest' => '17'],
            'delete' => ['method' => 'DELETE', 'path' => 'test-module/things/17', 'rest' => '17'],
        ];
    }

    #[DataProvider('provideResourceHandlerReceivesRestAndMethod')]
    public function testResourceHandlerReceivesRestAndMethod(string $method, string $path, string $rest): void
    {
        $this->registerStandardResourceHandler();
        $this->actAs('editor');
        $response = match ($method) {
            'POST' => $this->apiPost($path, []),
            'PATCH' => $this->apiPatch($path, []),
            'DELETE' => $this->apiDelete($path),
            default => $this->apiGet($path),
        };
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['rest' => $rest, 'method' => $method], $this->decode($response));
        $this->assertSame([[$method, $rest]], ThingsHandler::$calls);
    }

    public function testNonGetWithoutTokenIsRefusedBeforeHandlerRuns(): void
    {
        $this->registerStandardResourceHandler();
        $this->actAs('editor');
        $this->assertApiError($this->apiDelete('test-module/things/17', false), 403, 'invalid_csrf_token');
        $this->assertSame([], ThingsHandler::$calls);
    }

    public function testAnonymousRequestIsRefusedBeforeHandlerRuns(): void
    {
        $this->registerStandardResourceHandler();
        $this->loginAnonymously();
        $this->assertApiError($this->apiGet('test-module/things'), 401, 'unauthenticated');
        $this->assertSame([], ThingsHandler::$calls);
    }

    public function testApiExceptionFromResourceHandlerBecomesErrorEnvelope(): void
    {
        $this->registerStandardResourceHandler();
        $this->actAs('editor');
        $this->assertApiError($this->apiGet('test-module/things/conflict'), 409, 'test_conflict');
        $this->assertSame([['GET', 'conflict']], ThingsHandler::$calls);
    }

    public function testResourceHandlerAtServedClassAddressThrows(): void
    {
        Config::modify()->merge(ApiController::class, 'resource_handlers', [
            ['module' => 'cms', 'name' => 'pages', 'handler' => ThingsHandler::class],
        ]);
        $this->actAs('editor');
        $message = $this->getLogicExceptionMessage(fn () => $this->apiGet('cms/pages'));
        $this->assertStringContainsString(ThingsHandler::class, $message);
        $this->assertStringContainsString(SiteTree::class, $message);
        $this->assertSame([], ThingsHandler::$calls);
    }

    public function testResourceHandlerRegisteredTwiceThrows(): void
    {
        $this->registerStandardResourceHandler();
        Config::modify()->merge(ApiController::class, 'resource_handlers', [
            ['module' => 'test-module', 'name' => 'things', 'handler' => OtherThingsHandler::class],
        ]);
        $this->actAs('editor');
        $message = $this->getLogicExceptionMessage(fn () => $this->apiGet('test-module/things'));
        $this->assertStringContainsString(ThingsHandler::class, $message);
        $this->assertStringContainsString(OtherThingsHandler::class, $message);
    }

    public function testWriteHookRunsInsideTransactionWithSentKeys(): void
    {
        Config::modify()->merge(RecordWriter::class, 'extensions', [WriteHookExtension::class]);
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'Hooked']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([
            ['class' => Page::class, 'id' => $this->pageID, 'title' => 'Hooked', 'names' => ['Title'], 'depth' => $depth + 1],
        ], WriteHookExtension::$calls);
    }

    public function testThrowFromWriteHookLeavesRecordUnchanged(): void
    {
        Config::modify()->merge(RecordWriter::class, 'extensions', [WriteHookExtension::class]);
        WriteHookExtension::$isThrowing = true;
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'Hooked']);
        $this->assertApiError($response, 418, 'test_hook_refused');
        $this->assertCount(1, WriteHookExtension::$calls);
        $title = DB::prepared_query('SELECT "Title" FROM "SiteTree" WHERE "ID" = ?', [$this->pageID])->value();
        $this->assertSame('Old Title', $title);
    }

    public function testAdminCodeNamesNoClassOfTheModules(): void
    {
        $root = dirname(__DIR__, 3) . '/code';
        $offenders = [];
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            $contents = file_get_contents($file->getPathname());
            $relativePath = substr($file->getPathname(), strlen($root) + 1);
            $namesModule = preg_match('/SilverStripe\\\\{1,2}(AssetAdmin|VersionedAdmin|Reports|SessionManager|LinkField)\\\\/', $contents) === 1;
            $namesCms = str_starts_with($relativePath, 'Api/') && preg_match('/SilverStripe\\\\{1,2}CMS\\\\/', $contents) === 1;
            if ($namesModule || $namesCms) {
                $offenders[] = $relativePath;
            }
        }
        sort($offenders);
        $this->assertSame([], $offenders);
    }

    private function registerStandardSubResources(): void
    {
        Config::modify()->merge(ApiController::class, 'sub_resources', [
            ['name' => 'test-notes', 'list' => NotesListHandler::class],
            ['name' => 'test-notes', 'item' => NotesItemHandler::class],
            ['name' => 'test-list-only', 'list' => NotesListHandler::class],
            ['name' => 'test-item-only', 'item' => NotesItemHandler::class],
        ]);
    }

    private function registerStandardResourceHandler(): void
    {
        Config::modify()->merge(ApiController::class, 'resource_handlers', [
            ['module' => 'test-module', 'name' => 'things', 'handler' => ThingsHandler::class],
        ]);
    }

    private function getLogicExceptionMessage(callable $request): string
    {
        try {
            $request();
        } catch (LogicException $exception) {
            // The exception skips ApiController::handleRequest(), which would pop it off the controller stack
            Controller::curr()?->popCurrent();
            return $exception->getMessage();
        }
        $this->fail('Expected a LogicException');
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode($response->getBody(), true);
    }
}
