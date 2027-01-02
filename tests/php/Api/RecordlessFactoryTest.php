<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Forms\RecordlessFormHandler;
use SilverStripe\Admin\Forms\EditorEmailLinkFormFactory;
use SilverStripe\Admin\Forms\EditorExternalLinkFormFactory;
use SilverStripe\Admin\Forms\EditorPhoneLinkFormFactory;
use SilverStripe\Admin\Forms\RecordlessFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\AttributesFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\ContextFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\NoFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\PlainFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\RefusingFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFactoryTest\SectionFormFactory;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\CMS\Forms\AnchorLinkFormFactory;
use SilverStripe\CMS\Forms\InternalLinkFormFactory;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class RecordlessFactoryTest extends PageApiTestCase
{
    protected $usesDatabase = true;

    private const BASE = 'admin/api/admin/forms/';

    private const EMPTY_CONTEXT = ['Flag' => false, 'Count' => 0, 'Label' => ''];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(RecordlessFormHandler::class, 'form_factories', [
            'testContext' => ContextFormFactory::class,
            'testAttributes' => AttributesFormFactory::class,
            'testSection' => SectionFormFactory::class,
            'testNoForm' => NoFormFactory::class,
            'testRefusing' => RefusingFormFactory::class,
        ]);
    }

    /**
     * @param array|string $context A string is sent as the raw query string
     */
    private function queryOf(array|string $context): string
    {
        if (is_string($context)) {
            return $context === '' ? '' : '?' . $context;
        }
        return $context ? '?' . http_build_query(['context' => $context]) : '';
    }

    private function schemaOf(string $name, array|string $context = []): HTTPResponse
    {
        return $this->send('GET', RecordlessFactoryTest::BASE . $name . '/schema' . $this->queryOf($context), null, 'form-schema');
    }

    private function validate(string $name, array $body, array|string $context = []): HTTPResponse
    {
        return $this->send('POST', RecordlessFactoryTest::BASE . $name . ':validate' . $this->queryOf($context), $body, 'form-values');
    }

    /**
     * @return HTTPResponse[] The answer of the schema route, then the answer of :validate
     */
    private function bothRoutes(string $name, array|string $context = [], array $body = ['Name' => 'a']): array
    {
        return [$this->schemaOf($name, $context), $this->validate($name, $body, $context)];
    }

    private function assertBothRoutesRefuse(int $status, string $code, array $responses): void
    {
        foreach ($responses as $response) {
            $this->assertSingleError($status, $code, $response);
        }
    }

    private function assertSeenContext(array $expected, array $responses): void
    {
        [$schema, $validated] = $responses;
        $this->assertStatus(200, $schema);
        $this->assertStatus(200, $validated);
        $states = array_column($this->decode($schema)['state']['fields'], 'value', 'name');
        $this->assertSame($expected, json_decode($states['Seen'], true));
        $this->assertSame($expected, json_decode($this->decode($validated)['values']['Seen'], true));
    }

    public static function provideTheFactoryGetsEachContextValueInItsType(): array
    {
        return [
            'flag 1' => [
                'key' => 'flag',
                'value' => '1',
                'expected' => ['Flag' => true],
            ],
            'flag 0' => [
                'key' => 'flag',
                'value' => '0',
                'expected' => ['Flag' => false],
            ],
            'flag true' => [
                'key' => 'flag',
                'value' => 'true',
                'expected' => ['Flag' => true],
            ],
            'flag false' => [
                'key' => 'flag',
                'value' => 'false',
                'expected' => ['Flag' => false],
            ],
            'count 42' => [
                'key' => 'count',
                'value' => '42',
                'expected' => ['Count' => 42],
            ],
            'count 0' => [
                'key' => 'count',
                'value' => '0',
                'expected' => ['Count' => 0],
            ],
            'label with a space and an ampersand' => [
                'key' => 'label',
                'value' => 'a b&c',
                'expected' => ['Label' => 'a b&c'],
            ],
            'label of digits' => [
                'key' => 'label',
                'value' => '1',
                'expected' => ['Label' => '1'],
            ],
            'empty label' => [
                'key' => 'label',
                'value' => '',
                'expected' => ['Label' => ''],
            ],
        ];
    }

    #[DataProvider('provideTheFactoryGetsEachContextValueInItsType')]
    public function testTheFactoryGetsEachContextValueInItsType(string $key, string $value, array $expected): void
    {
        $this->actAs('editor');
        $this->assertSeenContext(
            array_replace(RecordlessFactoryTest::EMPTY_CONTEXT, $expected),
            $this->bothRoutes('test-context', [$key => $value])
        );
    }

    public function testKeysThatAreLeftOutGetTheEmptyValueOfTheirType(): void
    {
        $this->actAs('editor');
        $this->assertSeenContext(RecordlessFactoryTest::EMPTY_CONTEXT, $this->bothRoutes('test-context'));
        $response = $this->schemaOf('test-context', ['flag' => '1', 'count' => '7', 'label' => 'x']);
        $this->assertStatus(200, $response);
        $states = array_column($this->decode($response)['state']['fields'], 'value', 'name');
        $this->assertSame(['Flag' => true, 'Count' => 7, 'Label' => 'x'], json_decode($states['Seen'], true));
    }

    public function testAnUnknownContextKeyIsRefused(): void
    {
        $this->actAs('editor');
        foreach ([['nope' => '1'], ['flag' => '1', 'nope' => '1'], ['Flag' => '1']] as $context) {
            $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('test-context', $context));
        }
    }

    public static function provideAValueThatTheTypeDoesNotAcceptIsRefused(): array
    {
        return [
            'empty flag' => ['key' => 'flag', 'value' => ''],
            'flag 2' => ['key' => 'flag', 'value' => '2'],
            'flag yes' => ['key' => 'flag', 'value' => 'yes'],
            'flag on' => ['key' => 'flag', 'value' => 'on'],
            'flag in upper case' => ['key' => 'flag', 'value' => 'TRUE'],
            'empty count' => ['key' => 'count', 'value' => ''],
            'negative count' => ['key' => 'count', 'value' => '-1'],
            'decimal count' => ['key' => 'count', 'value' => '1.5'],
            'count with a letter after it' => ['key' => 'count', 'value' => '5x'],
            'count of letters' => ['key' => 'count', 'value' => 'abc'],
            'count with a space before it' => ['key' => 'count', 'value' => ' 5'],
            'list for a flag' => ['key' => 'flag', 'value' => ['1']],
            'list for a count' => ['key' => 'count', 'value' => ['1']],
            'list for a label' => ['key' => 'label', 'value' => ['1']],
        ];
    }

    #[DataProvider('provideAValueThatTheTypeDoesNotAcceptIsRefused')]
    public function testAValueThatTheTypeDoesNotAcceptIsRefused(string $key, string|array $value): void
    {
        $this->actAs('editor');
        $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('test-context', [$key => $value]));
    }

    public static function provideAContextThatIsNoGroupOfStringsIsRefused(): array
    {
        return [
            'string' => ['query' => 'context=x'],
            'empty string' => ['query' => 'context='],
            'list' => ['query' => 'context[]=1'],
        ];
    }

    #[DataProvider('provideAContextThatIsNoGroupOfStringsIsRefused')]
    public function testAContextThatIsNoGroupOfStringsIsRefused(string $query): void
    {
        $this->actAs('editor');
        $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('test-context', $query));
    }

    public static function provideTheLinkFormsRefuseAMalformedContext(): array
    {
        return [
            'itemID of letters' => ['context' => ['itemID' => 'abc']],
            'negative itemID' => ['context' => ['itemID' => '-1']],
            'empty itemID' => ['context' => ['itemID' => '']],
            'requireLinkText yes' => ['context' => ['requireLinkText' => 'yes']],
            'unknown key' => ['context' => ['fileID' => '5']],
        ];
    }

    #[DataProvider('provideTheLinkFormsRefuseAMalformedContext')]
    public function testTheLinkFormsRefuseAMalformedContext(array $context): void
    {
        $page = $this->createPage('Linked page');
        $this->actAs('editor');
        $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('editor-anchor-link', $context, ['PageID' => $page->ID]));
        $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('editor-phone-link', $context, ['Link' => '+64 21 123']));
    }

    public static function provideEachLinkFormTakesTheTwoKeysAndRequiresCmsAccess(): array
    {
        return [
            'external' => ['class' => EditorExternalLinkFormFactory::class],
            'email' => ['class' => EditorEmailLinkFormFactory::class],
            'phone' => ['class' => EditorPhoneLinkFormFactory::class],
            'internal' => ['class' => InternalLinkFormFactory::class],
            'anchor' => ['class' => AnchorLinkFormFactory::class],
        ];
    }

    #[DataProvider('provideEachLinkFormTakesTheTwoKeysAndRequiresCmsAccess')]
    public function testEachLinkFormTakesTheTwoKeysAndRequiresCmsAccess(string $class): void
    {
        $factory = $class::create();
        $this->assertInstanceOf(RecordlessFormFactory::class, $factory);
        $keys = $factory->getContextKeys();
        ksort($keys);
        $this->assertSame([
            'itemID' => ['name' => 'ItemID', 'type' => 'int'],
            'requireLinkText' => ['name' => 'RequireLinkText', 'type' => 'bool'],
        ], $keys);
        $this->assertSame('CMS_ACCESS', $factory->getRequiredPermission());
    }

    public function testAUserWithoutThePermissionOfTheFactoryIsRefused(): void
    {
        $member = Member::create(['Email' => 'security-only@example.com']);
        $member->write();
        $group = Group::create(['Title' => 'Security only']);
        $group->write();
        Permission::grant($group->ID, 'CMS_ACCESS_SecurityAdmin');
        $group->Members()->add($member);
        $this->logInAs($member);
        $this->assertBothRoutesRefuse(403, 'forbidden', $this->bothRoutes('test-section'));
        $this->assertBothRoutesRefuse(403, 'forbidden', $this->bothRoutes('test-section', ['nope' => '1']));
        foreach ($this->bothRoutes('test-context') as $response) {
            $this->assertStatus(200, $response);
        }
        $this->actAs('editor');
        foreach ($this->bothRoutes('test-section') as $response) {
            $this->assertStatus(200, $response);
        }
    }

    public function testAFactoryThatAnswersNoFormIsNotFound(): void
    {
        $this->actAs('editor');
        $this->assertBothRoutesRefuse(404, 'not_found', $this->bothRoutes('test-no-form'));
        $this->assertBothRoutesRefuse(400, 'invalid_filter', $this->bothRoutes('test-no-form', ['nope' => '1']));
        foreach ($this->bothRoutes('test-refusing') as $response) {
            $error = $this->assertSingleError(422, 'validation_failed', $response, 'Name');
            $this->assertSame('This form has no file.', $error['value']);
        }
    }

    public function testARegisteredClassWithoutTheInterfaceThrowsAndNamesItself(): void
    {
        Config::modify()->merge(RecordlessFormHandler::class, 'form_factories', [
            'testPlain' => PlainFormFactory::class,
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage(PlainFormFactory::class);
        RecordlessFormHandler::singleton()->getFactories();
    }

    public function testAttributesKeepTheirOrderAndTypeAndLoseTheEmptyOnes(): void
    {
        $this->actAs('editor');
        $response = $this->validate('test-attributes', ['Name' => 'Hello'], ['count' => '7']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['values', 'attributes'], array_keys($body));
        $this->assertSame('Hello', $body['values']['Name']);
        $this->assertSame([
            'zebra' => 'Hello',
            'context' => '{"Flag":false,"Count":7,"Label":""}',
            'width' => 600,
            'ratio' => 1.5,
            'zero' => 0,
            'apple' => 'last',
        ], $body['attributes']);
    }

    public static function provideAttributesWithNoEntryAreAnEmptyObject(): array
    {
        return [
            'only empty entries' => ['name' => 'blank'],
            'empty list' => ['name' => 'nothing'],
        ];
    }

    #[DataProvider('provideAttributesWithNoEntryAreAnEmptyObject')]
    public function testAttributesWithNoEntryAreAnEmptyObject(string $name): void
    {
        $this->actAs('editor');
        $response = $this->validate('test-attributes', ['Name' => $name]);
        $this->assertStatus(200, $response);
        $this->assertStringContainsString('"attributes":{}', (string) $response->getBody());
    }

    public function testARefusalOfBuildAttributesIsTheAnswer(): void
    {
        $this->actAs('editor');
        $error = $this->assertSingleError(422, 'validation_failed', $this->validate('test-attributes', ['Name' => 'refused']), 'Name');
        $this->assertSame('This name has no address.', $error['value']);
    }

    public function testARefusedBodyAndTheSchemaNeverBuildAttributes(): void
    {
        AttributesFormFactory::$buildCount = 0;
        $this->actAs('editor');
        $this->assertStatus(200, $this->schemaOf('test-attributes'));
        $this->assertSame(0, AttributesFormFactory::$buildCount);
        $this->assertSingleError(422, 'validation_failed', $this->validate('test-attributes', ['Name' => '']), 'Name');
        $this->assertSame(0, AttributesFormFactory::$buildCount);
        $this->assertSingleError(422, 'field_not_writable', $this->validate('test-attributes', ['Name' => 'a', 'Bogus' => 'x']), 'Bogus');
        $this->assertSame(0, AttributesFormFactory::$buildCount);
        $this->assertSingleError(400, 'invalid_json', $this->validate('test-attributes', ['a']));
        $this->assertSame(0, AttributesFormFactory::$buildCount);
        $this->assertSingleError(400, 'invalid_filter', $this->validate('test-attributes', ['Name' => 'a'], ['nope' => '1']));
        $this->assertSame(0, AttributesFormFactory::$buildCount);
        $this->assertStatus(200, $this->validate('test-attributes', ['Name' => 'a']));
        $this->assertSame(1, AttributesFormFactory::$buildCount);
    }

    public static function provideAFormWithNoAttributesAnswersNoKeyForThem(): array
    {
        return [
            'external' => ['name' => 'editor-external-link', 'body' => ['Link' => 'https://example.com']],
            'email' => ['name' => 'editor-email-link', 'body' => ['Link' => 'someone@example.com']],
            'phone' => ['name' => 'editor-phone-link', 'body' => ['Link' => '+64 21 123']],
            'internal' => ['name' => 'editor-internal-link', 'body' => null],
            'anchor' => ['name' => 'editor-anchor-link', 'body' => null],
        ];
    }

    #[DataProvider('provideAFormWithNoAttributesAnswersNoKeyForThem')]
    public function testAFormWithNoAttributesAnswersNoKeyForThem(string $name, ?array $body): void
    {
        $body ??= ['PageID' => $this->createPage('Linked page')->ID];
        $this->actAs('editor');
        $response = $this->validate($name, $body);
        $this->assertStatus(200, $response);
        $this->assertSame(['values'], array_keys($this->decode($response)));
    }
}
