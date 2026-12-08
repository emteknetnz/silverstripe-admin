<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Versioned\Versioned;
use stdClass;
use TractorCow\Fluent\Extension\FluentVersionedExtension;
use TractorCow\Fluent\Model\Domain;
use TractorCow\Fluent\Model\Locale;
use TractorCow\Fluent\State\FluentState;

class LocaleApiTest extends ApiTestCase
{
    private const DRAFT_TABLE = 'SiteTree_Localised';

    private const LIVE_TABLE = 'SiteTree_Localised_Live';

    private int $parentID = 0;

    private int $helloID = 0;

    private int $childAID = 0;

    private int $childBID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->logInWithPermission('ADMIN');
        Locale::create(['Locale' => 'en_NZ', 'Title' => 'English', 'URLSegment' => 'en', 'IsGlobalDefault' => 1])->write();
        Locale::create(['Locale' => 'de_DE', 'Title' => 'German', 'URLSegment' => 'de', 'IsGlobalDefault' => 0])->write();
        Locale::clearCached();
        Domain::clearCached();
        FluentVersionedExtension::reset();
        FluentState::singleton()->withState(function (FluentState $state): void {
            $state->setLocale('en_NZ');
            $parent = $this->createPublishedPage('Locale Parent', 0);
            $hello = $this->createPublishedPage('Hello', $parent->ID);
            $childA = $this->createPublishedPage('Child A', $hello->ID);
            $childB = $this->createPublishedPage('Child B', $hello->ID);
            $this->parentID = $parent->ID;
            $this->helloID = $hello->ID;
            $this->childAID = $childA->ID;
            $this->childBID = $childB->ID;
        });
        $this->draftInGerman($this->childAID, 'Kind A');
        FluentVersionedExtension::reset();
        $this->logOut();
    }

    public static function provideUnknownLocaleIsRefusedOnEveryRoute(): array
    {
        return [
            'record' => ['path' => 'cms/pages/{H}'],
            'list' => ['path' => 'cms/pages'],
            'children' => ['path' => 'cms/pages/{H}/children'],
            'schema' => ['path' => 'cms/pages/{H}/schema'],
            'other module' => ['path' => 'framework/members'],
            'root' => ['path' => ''],
        ];
    }

    #[DataProvider('provideUnknownLocaleIsRefusedOnEveryRoute')]
    public function testUnknownLocaleIsRefusedOnEveryRoute(string $path): void
    {
        $this->actAs('admin');
        $response = $this->apiGet(str_replace('{H}', (string) $this->helloID, $path), ['locale' => 'xx_XX']);
        $this->assertApiError($response, 400, 'invalid_locale');
    }

    public function testLocaleThatIsNotASingleStringIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => ['de_DE']]);
        $this->assertApiError($response, 400, 'invalid_locale');
    }

    public function testSiteWithNoLocalesRefusesAnyLocale(): void
    {
        $this->deleteAllLocales();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => 'en_NZ']);
        $this->assertApiError($response, 400, 'invalid_locale');
    }

    public function testSiteWithNoLocalesAndNoParameterReadsUnchanged(): void
    {
        $this->deleteAllLocales();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertFalse(array_key_exists('locale', $body['meta']));
        $this->assertSame($this->helloID, $body['ID']);
    }

    public function testNoParameterRunsInDefaultLocaleNotFluentQueryParameter(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->childAID}", ['l' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Child A', $body['Title']);
        $this->assertSame('en_NZ', $body['meta']['locale']['code'] ?? null);
    }

    public function testReadInLocaleWithNoTranslationFallsBackAndSaysSo(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Hello', $body['Title']);
        $this->assertSame(['code' => 'de_DE', 'localised' => false, 'sourceLocale' => null], $body['meta']['locale'] ?? null);
        $this->assertSame('not_localised', $body['meta']['status']);
    }

    public function testReadInLocaleWithTranslationShowsTranslatedValues(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->childAID}", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Kind A', $body['Title']);
        $this->assertSame(['code' => 'de_DE', 'localised' => true, 'sourceLocale' => 'de_DE'], $body['meta']['locale'] ?? null);
    }

    public function testPatchInLocaleWherePageIsNotDraftedIsRefusedAndWritesNothing(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->helloID}?locale=de_DE", ['Title' => 'X']);
        $this->assertApiError($response, 422, 'not_localised');
        $this->assertSame(0, $this->countLocalised(self::DRAFT_TABLE, $this->helloID, 'de_DE'));
        $this->assertSame('Hello', $this->findLocalisedTitle(self::DRAFT_TABLE, $this->helloID, 'en_NZ'));
    }

    public function testPublishInLocaleWherePageIsNotDraftedIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->helloID}:publish?locale=de_DE", new stdClass());
        $this->assertApiError($response, 422, 'not_localised');
        $this->assertSame(0, $this->countLocalised(self::LIVE_TABLE, $this->helloID, 'de_DE'));
        $this->assertSame(0, $this->countLocalised(self::DRAFT_TABLE, $this->helloID, 'de_DE'));
    }

    public function testLocaliseCopiesPageToTargetAsDraftAndLeavesSourceAlone(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->helloID}:localise", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->helloID, $body['ID'] ?? null);
        $this->assertSame(1, $this->countLocalised(self::DRAFT_TABLE, $this->helloID, 'de_DE'));
        $this->assertSame('Hello', $this->findLocalisedTitle(self::DRAFT_TABLE, $this->helloID, 'de_DE'));
        $this->assertSame(0, $this->countLocalised(self::LIVE_TABLE, $this->helloID, 'de_DE'));
        $this->assertSame('Hello', $this->findLocalisedTitle(self::DRAFT_TABLE, $this->helloID, 'en_NZ'));
        $this->assertSame('Hello', $this->findLocalisedTitle(self::LIVE_TABLE, $this->helloID, 'en_NZ'));
    }

    public function testLocaliseToLocaleWherePageIsAlreadyDraftedIsConflict(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->childAID}:localise", ['locale' => 'de_DE']);
        $this->assertApiError($response, 409, 'already_localised');
        $this->assertSame('Kind A', $this->findLocalisedTitle(self::DRAFT_TABLE, $this->childAID, 'de_DE'));
        $this->assertSame(1, $this->countLocalised(self::DRAFT_TABLE, $this->childAID, 'de_DE'));
    }

    public function testLocaliseToUnknownTargetIsValidationFailureOnLocale(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->helloID}:localise", ['locale' => 'xx_XX']);
        $this->assertApiError($response, 422, 'validation_failed', 'locale');
        $this->assertSame(0, $this->countLocalised(self::DRAFT_TABLE, $this->helloID, 'xx_XX'));
        $this->assertSame(0, $this->countLocalised(self::DRAFT_TABLE, $this->helloID, 'de_DE'));
    }

    public function testPatchInDraftedLocaleChangesThatLocaleOnly(): void
    {
        $this->actAs('admin');
        $patch = $this->apiPatch("cms/pages/{$this->childAID}?locale=de_DE", ['Title' => 'Hallo']);
        $german = $this->decode($this->apiGet("cms/pages/{$this->childAID}", ['locale' => 'de_DE']));
        $english = $this->decode($this->apiGet("cms/pages/{$this->childAID}", ['locale' => 'en_NZ']));
        $germanSettings = $this->decode($this->apiGet("cms/pages/{$this->childAID}", ['locale' => 'de_DE', 'variant' => 'settings']));
        $englishSettings = $this->decode($this->apiGet("cms/pages/{$this->childAID}", ['locale' => 'en_NZ', 'variant' => 'settings']));
        $this->assertSame(200, $patch->getStatusCode());
        $this->assertSame('Hallo', $german['Title']);
        $this->assertSame('Child A', $english['Title']);
        $this->assertSame($this->helloID, $germanSettings['ParentID']);
        $this->assertSame($this->helloID, $englishSettings['ParentID']);
        $this->assertSame('Child A', $this->findLocalisedTitle(self::DRAFT_TABLE, $this->childAID, 'en_NZ'));
    }

    public function testPublishInDraftedLocalePublishesThatLocaleOnly(): void
    {
        $this->logInWithPermission('ADMIN');
        $this->draftInGerman($this->childAID, 'Hallo');
        FluentVersionedExtension::reset();
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->childAID}:publish?locale=de_DE", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Hallo', $this->findLocalisedTitle(self::LIVE_TABLE, $this->childAID, 'de_DE'));
        $this->assertSame('Child A', $this->findLocalisedTitle(self::LIVE_TABLE, $this->childAID, 'en_NZ'));
    }

    public function testLocalesListsEachLocaleWithTheRecordFlags(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->childAID}/locales");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([
            'items' => [
                ['locale' => 'en_NZ', 'title' => 'English', 'isDefault' => true, 'localised' => true, 'published' => true, 'modified' => false],
                ['locale' => 'de_DE', 'title' => 'German', 'isDefault' => false, 'localised' => true, 'published' => false, 'modified' => false],
            ],
        ], $body);
    }

    public function testLocalesOfUntranslatedPageMarksOtherLocaleNotLocalised(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/locales");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(
            ['locale' => 'de_DE', 'title' => 'German', 'isDefault' => false, 'localised' => false, 'published' => false, 'modified' => false],
            $body['items'][1] ?? null
        );
        $this->assertCount(2, $body['items']);
    }

    public function testNeighbourSubResourceStillAnswers(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/anchors", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('items', $body);
        $this->assertIsArray($body['items']);
    }

    public function testChildrenInLocaleListEveryChildTranslatedWhereATranslationExists(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/children", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $body['total']);
        $titles = [];
        foreach ($body['items'] as $item) {
            $titles[$item['ID']] = $item['Title'];
        }
        ksort($titles);
        $this->assertSame([$this->childAID => 'Kind A', $this->childBID => 'Child B'], $titles);
    }

    public function testContentSchemaMarksLocalisedFieldsAndGivesPlainTitles(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/schema", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'Title');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $this->assertTrue($fields[0]['data']['localised'] ?? null);
        $this->assertSame('Page name', $fields[0]['title']);
    }

    public function testSettingsSchemaDoesNotMarkSharedField(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/schema", ['locale' => 'de_DE', 'variant' => 'settings']);
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'ParentID');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $this->assertFalse($fields[0]['data']['localised'] ?? false);
    }

    public function testServedSchemaHasNoFluentLocaleGrid(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->helloID}/schema", ['locale' => 'de_DE']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->findFields($body['schema']['fields'] ?? [], 'RecordLocales'));
    }

    public function testMemberWithoutAccessToLocaleIsRefused(): void
    {
        $this->logInAsMemberWithAccessToEnglishOnly();
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => 'de_DE']);
        $this->assertApiError($response, 403, 'locale_forbidden');
    }

    public function testMemberWithAccessToLocaleReadsInIt(): void
    {
        $this->logInAsMemberWithAccessToEnglishOnly();
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => 'en_NZ']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Hello', $body['Title']);
    }

    public function testNoUserIsUnauthenticatedWhateverTheLocale(): void
    {
        $this->loginAnonymously();
        $response = $this->apiGet("cms/pages/{$this->helloID}", ['locale' => 'xx_XX']);
        $this->assertApiError($response, 401, 'unauthenticated');
    }

    public function testAdminCodeNamesNoClassOfTheLocalisationModule(): void
    {
        $root = dirname(__DIR__, 3) . '/code';
        $offenders = [];
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            if (preg_match('/TractorCow\\\\{1,2}Fluent/', file_get_contents($file->getPathname())) === 1) {
                $offenders[] = substr($file->getPathname(), strlen($root) + 1);
            }
        }
        sort($offenders);
        $this->assertSame([], $offenders);
    }

    private function createPublishedPage(string $title, int $parentID): Page
    {
        $page = Page::create(['Title' => $title, 'ParentID' => $parentID]);
        $page->write();
        $page->publishRecursive();
        return $page;
    }

    private function draftInGerman(int $id, string $title): void
    {
        FluentState::singleton()->withState(function (FluentState $state) use ($id, $title): void {
            $state->setLocale('de_DE');
            $page = Page::get()->byID($id);
            $page->Title = $title;
            $page->writeToStage(Versioned::DRAFT);
        });
    }

    private function deleteAllLocales(): void
    {
        $this->logInWithPermission('ADMIN');
        foreach (Locale::get() as $locale) {
            $locale->delete();
        }
        Locale::clearCached();
        Domain::clearCached();
        FluentVersionedExtension::reset();
    }

    private function logInAsMemberWithAccessToEnglishOnly(): void
    {
        $this->logInWithPermission('ADMIN');
        $group = Group::create(['Title' => 'NZ only']);
        $group->write();
        Permission::grant($group->ID, 'CMS_ACCESS_CMSMain');
        Permission::grant($group->ID, Locale::CMS_ACCESS_FLUENT_LOCALE . 'en_NZ');
        $member = Member::create(['Email' => 'nz-only@example.com']);
        $member->write();
        $member->Groups()->add($group);
        Permission::reset();
        $this->logInAs($member);
    }

    private function countLocalised(string $table, int $id, string $locale): int
    {
        return (int) DB::prepared_query("SELECT COUNT(*) FROM \"$table\" WHERE \"RecordID\" = ? AND \"Locale\" = ?", [$id, $locale])->value();
    }

    private function findLocalisedTitle(string $table, int $id, string $locale): ?string
    {
        $title = DB::prepared_query("SELECT \"Title\" FROM \"$table\" WHERE \"RecordID\" = ? AND \"Locale\" = ?", [$id, $locale])->value();
        return $title === false ? null : $title;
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
