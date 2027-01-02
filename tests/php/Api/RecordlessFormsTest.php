<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Forms\RecordlessFormHandler;
use SilverStripe\Admin\Forms\EditorEmailLinkFormFactory;
use SilverStripe\Admin\Forms\EditorExternalLinkFormFactory;
use SilverStripe\Admin\Forms\EditorPhoneLinkFormFactory;
use SilverStripe\Admin\Tests\Api\RecordlessFormsTest\ListLinkFormFactory;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\AssetAdmin\Forms\EmbedPlacementFormFactory;
use SilverStripe\AssetAdmin\Forms\FileLinkFormFactory;
use SilverStripe\AssetAdmin\Forms\InsertMediaFormFactory;
use SilverStripe\AssetAdmin\Forms\RemoteFileFormFactory;
use SilverStripe\CMS\Forms\AnchorLinkFormFactory;
use SilverStripe\CMS\Forms\InternalLinkFormFactory;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\SecurityToken;

class RecordlessFormsTest extends PageApiTestCase
{
    protected $usesDatabase = true;

    private const BASE = 'admin/api/admin/forms/';

    private function schemaOf(string $name, array $context = []): HTTPResponse
    {
        $query = $context ? '?' . http_build_query(['context' => $context]) : '';
        return $this->send('GET', RecordlessFormsTest::BASE . $name . '/schema' . $query, null, 'form-schema');
    }

    private function validate(string $name, array $body, array $context = []): HTTPResponse
    {
        $query = $context ? '?' . http_build_query(['context' => $context]) : '';
        return $this->send('POST', RecordlessFormsTest::BASE . $name . ':validate' . $query, $body, 'form-values');
    }

    private function fieldsOf(HTTPResponse $response): array
    {
        return $this->decode($response)['schema']['fields'];
    }

    private function fieldNamesOf(HTTPResponse $response): array
    {
        return array_column($this->fieldsOf($response), 'name');
    }

    private function stateNamesOf(HTTPResponse $response): array
    {
        return array_column($this->decode($response)['state']['fields'], 'name');
    }

    private function fieldNamed(HTTPResponse $response, string $name): array
    {
        foreach ($this->fieldsOf($response) as $field) {
            if ($field['name'] === $name) {
                return $field;
            }
        }
        $this->fail("The schema has no field $name");
    }

    private function valuesOf(HTTPResponse $response): array
    {
        return $this->decode($response)['values'];
    }

    public static function provideSchemaOfEachForm(): array
    {
        return [
            'external' => [
                'name' => 'editor-external-link',
                'fields' => ['Link', 'Description', 'Anchor', 'TargetBlank'],
            ],
            'email' => [
                'name' => 'editor-email-link',
                'fields' => ['Link', 'Subject', 'Description'],
            ],
            'phone' => [
                'name' => 'editor-phone-link',
                'fields' => ['Link', 'Description'],
            ],
            'internal' => [
                'name' => 'editor-internal-link',
                'fields' => ['PageID', 'Description', 'TargetBlank'],
            ],
            'anchor' => [
                'name' => 'editor-anchor-link',
                'fields' => ['PageID', 'Anchor', 'Description', 'TargetBlank'],
            ],
        ];
    }

    #[DataProvider('provideSchemaOfEachForm')]
    public function testSchemaOfEachForm(string $name, array $fields): void
    {
        $this->actAs('editor');
        $response = $this->schemaOf($name);
        $this->assertStatus(200, $response);
        $this->assertSame('ApiForm_forms_' . $name, $this->decode($response)['schema']['name']);
        $this->assertSame($fields, $this->fieldNamesOf($response));
        $states = $this->stateNamesOf($response);
        sort($states);
        $sorted = $fields;
        sort($sorted);
        $this->assertSame($sorted, $states);
        foreach ($this->fieldsOf($response) as $field) {
            $this->assertSame('Form_ApiForm_forms_' . $name . '_' . $field['name'], $field['id']);
        }
        $this->assertStringEndsWith('/admin/api/admin/forms/' . $name . ':validate', $this->decode($response)['schema']['action']);
    }

    public static function provideRequireLinkTextAddsText(): array
    {
        return [
            'external' => [
                'name' => 'editor-external-link',
                'fields' => ['Link', 'Text', 'Description', 'Anchor', 'TargetBlank'],
            ],
            'email' => [
                'name' => 'editor-email-link',
                'fields' => ['Link', 'Text', 'Subject', 'Description'],
            ],
            'phone' => [
                'name' => 'editor-phone-link',
                'fields' => ['Link', 'Text', 'Description'],
            ],
            'internal' => [
                'name' => 'editor-internal-link',
                'fields' => ['PageID', 'Text', 'Description', 'TargetBlank'],
            ],
            'anchor' => [
                'name' => 'editor-anchor-link',
                'fields' => ['PageID', 'Text', 'Anchor', 'Description', 'TargetBlank'],
            ],
        ];
    }

    #[DataProvider('provideRequireLinkTextAddsText')]
    public function testRequireLinkTextAddsText(string $name, array $fields): void
    {
        $this->actAs('editor');
        $response = $this->schemaOf($name, ['requireLinkText' => 1]);
        $this->assertStatus(200, $response);
        $this->assertSame($fields, $this->fieldNamesOf($response));
    }

    public function testTheFormsAreReadFromRecordlessFormHandlerConfig(): void
    {
        $config = RecordlessFormHandler::config()->get('form_factories');
        ksort($config);
        $this->assertSame([
            'EditorEmailLink' => EditorEmailLinkFormFactory::class,
            'EditorExternalLink' => EditorExternalLinkFormFactory::class,
            'EditorPhoneLink' => EditorPhoneLinkFormFactory::class,
            'editorAnchorLink' => AnchorLinkFormFactory::class,
            'editorEmbed' => EmbedPlacementFormFactory::class,
            'editorEmbedUrl' => RemoteFileFormFactory::class,
            'editorFileLink' => FileLinkFormFactory::class,
            'editorImage' => InsertMediaFormFactory::class,
            'editorInternalLink' => InternalLinkFormFactory::class,
        ], $config);
        $factories = RecordlessFormHandler::singleton()->getFactories();
        ksort($factories);
        $this->assertSame([
            'editor-anchor-link' => AnchorLinkFormFactory::class,
            'editor-email-link' => EditorEmailLinkFormFactory::class,
            'editor-embed' => EmbedPlacementFormFactory::class,
            'editor-embed-url' => RemoteFileFormFactory::class,
            'editor-external-link' => EditorExternalLinkFormFactory::class,
            'editor-file-link' => FileLinkFormFactory::class,
            'editor-image' => InsertMediaFormFactory::class,
            'editor-internal-link' => InternalLinkFormFactory::class,
            'editor-phone-link' => EditorPhoneLinkFormFactory::class,
        ], $factories);
    }

    public function testApiNameIsTheRegisteredKeyWithAHyphenBeforeEachInnerCapital(): void
    {
        $this->actAs('editor');
        Config::modify()->merge(RecordlessFormHandler::class, 'form_factories', [
            'myCustomLink' => EditorPhoneLinkFormFactory::class,
        ]);
        $response = $this->schemaOf('my-custom-link');
        $this->assertStatus(200, $response);
        $this->assertSame('ApiForm_forms_my-custom-link', $this->decode($response)['schema']['name']);
        $this->assertSame(['Link', 'Description'], $this->fieldNamesOf($response));
        foreach (['myCustomLink', 'mycustomlink', 'EditorExternalLink', 'editorexternallink'] as $name) {
            $this->assertSingleError(404, 'not_found', $this->schemaOf($name));
        }
    }

    public function testARunOfCapitalsGetsAHyphenBeforeEachOfThem(): void
    {
        $this->actAs('editor');
        Config::modify()->merge(RecordlessFormHandler::class, 'form_factories', [
            'TestSMSLink' => EditorPhoneLinkFormFactory::class,
        ]);
        $response = $this->schemaOf('test-s-m-s-link');
        $this->assertStatus(200, $response);
        $this->assertSame('ApiForm_forms_test-s-m-s-link', $this->decode($response)['schema']['name']);
        $this->assertSingleError(404, 'not_found', $this->schemaOf('test-smslink'));
    }

    public function testAnUnregisteredNameIsNotFoundOnBothRoutes(): void
    {
        $this->actAs('editor');
        $this->assertSingleError(404, 'not_found', $this->schemaOf('editor-nope-link'));
        $this->assertSingleError(404, 'not_found', $this->validate('editor-nope-link', ['Link' => 'x']));
        Config::modify()->set(RecordlessFormHandler::class, 'form_factories', [
            'EditorExternalLink' => EditorExternalLinkFormFactory::class,
        ]);
        $this->assertSingleError(404, 'not_found', $this->schemaOf('editor-phone-link'));
        $this->assertSingleError(404, 'not_found', $this->validate('editor-phone-link', ['Link' => '+64 21 123']));
        $this->assertStatus(200, $this->schemaOf('editor-external-link'));
    }

    public function testTheSchemaRouteIgnoresTheFormschemaRequestHeader(): void
    {
        $this->actAs('editor');
        $response = $this->apiRequest(
            'GET',
            RecordlessFormsTest::BASE . 'editor-email-link/schema',
            'form-schema',
            null,
            ['X-Formschema-Request' => 'state']
        );
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $this->assertArrayNotHasKey('etag', $body);
    }

    public function testNoFieldCarriesAUrl(): void
    {
        $this->actAs('editor');
        $response = $this->schemaOf('editor-anchor-link');
        $this->assertStatus(200, $response);
        $pattern = '/^url|(url|link|endpoint)$/i';
        $walk = function (array $fields) use (&$walk, $pattern): void {
            foreach ($fields as $field) {
                foreach (array_keys($field) as $key) {
                    $this->assertDoesNotMatchRegularExpression($pattern, (string) $key);
                }
                foreach (array_keys($field['data'] ?? []) as $key) {
                    $this->assertDoesNotMatchRegularExpression($pattern, (string) $key);
                }
                $walk($field['children'] ?? []);
            }
        };
        $walk($this->fieldsOf($response));
        $this->assertArrayNotHasKey('endpoint', $this->fieldNamed($response, 'Anchor')['data'] ?? []);
        $this->assertArrayNotHasKey('urlTree', $this->fieldNamed($response, 'PageID')['data'] ?? []);
        $body = (string) $response->getBody();
        $this->assertStringNotContainsString('/field/', $body);
        $this->assertStringNotContainsString('linkModalForm', $body);
        $this->assertStringNotContainsString('admin/modals', $body);
    }

    public static function provideThePageFieldIsATreePicker(): array
    {
        return [
            'internal' => ['name' => 'editor-internal-link'],
            'anchor' => ['name' => 'editor-anchor-link'],
        ];
    }

    #[DataProvider('provideThePageFieldIsATreePicker')]
    public function testThePageFieldIsATreePicker(string $name): void
    {
        $this->actAs('editor');
        $response = $this->schemaOf($name);
        $this->assertStatus(200, $response);
        $field = $this->fieldNamed($response, 'PageID');
        $this->assertSame('ApiTreePicker', $field['component']);
        $picker = $field['data']['picker'];
        ksort($picker);
        $this->assertSame(
            ['kind' => 'tree', 'list' => '/admin/api/cms/pages', 'multiple' => false, 'selected' => []],
            $picker
        );
    }

    public function testItemIDPreselectsThePage(): void
    {
        $page = $this->createPage('Linked page');
        $this->actAs('editor');
        $response = $this->schemaOf('editor-anchor-link', ['itemID' => $page->ID]);
        $this->assertStatus(200, $response);
        $value = null;
        foreach ($this->decode($response)['state']['fields'] as $state) {
            if ($state['name'] === 'PageID') {
                $value = $state['value'];
            }
        }
        $this->assertSame($page->ID, (int) $value);
        $this->assertSame(
            [['ID' => $page->ID, 'Title' => 'Linked page']],
            $this->fieldNamed($response, 'PageID')['data']['picker']['selected']
        );
    }

    public function testAFieldNameLosesATrailingBrackets(): void
    {
        $this->actAs('editor');
        Config::modify()->merge(RecordlessFormHandler::class, 'form_factories', [
            'ListLink' => ListLinkFormFactory::class,
        ]);
        $response = $this->schemaOf('list-link');
        $this->assertStatus(200, $response);
        $this->assertSame(['Link', 'Kinds'], $this->fieldNamesOf($response));
        $states = $this->stateNamesOf($response);
        sort($states);
        $this->assertSame(['Kinds', 'Link'], $states);
        $this->assertSame('Form_ApiForm_forms_list-link_Kinds', $this->fieldNamed($response, 'Kinds')['id']);
        $this->assertStringNotContainsString('Kinds[]', (string) $response->getBody());
        $validated = $this->validate('list-link', ['Link' => 'x', 'Kinds' => ['a']]);
        $this->assertStatus(200, $validated);
        $keys = array_keys($this->valuesOf($validated));
        sort($keys);
        $this->assertSame(['Kinds', 'Link'], $keys);
    }

    public function testValidateAnswersTheLoadedValuesAndStoresNothing(): void
    {
        $this->actAs('editor');
        $pages = SiteTree::get()->count();
        $members = Member::get()->count();
        $response = $this->validate('editor-external-link', [
            'Link' => 'https://example.com/a?b=1',
            'Description' => 'Docs',
            'Anchor' => 'top',
            'TargetBlank' => true,
        ]);
        $this->assertStatus(200, $response);
        $this->assertSame(['values'], array_keys($this->decode($response)));
        $values = $this->valuesOf($response);
        $keys = array_keys($values);
        sort($keys);
        $this->assertSame(['Anchor', 'Description', 'Link', 'TargetBlank'], $keys);
        $this->assertSame('https://example.com/a?b=1', $values['Link']);
        $this->assertSame('Docs', $values['Description']);
        $this->assertSame('top', $values['Anchor']);
        $this->assertTrue((bool) $values['TargetBlank']);
        $this->assertSame($pages, SiteTree::get()->count());
        $this->assertSame($members, Member::get()->count());
    }

    public function testValidateAnswersEveryDataFieldOfTheForm(): void
    {
        $page = $this->createPage('Target');
        $this->actAs('editor');
        $phone = $this->validate('editor-phone-link', ['Link' => '+64 21 123']);
        $this->assertStatus(200, $phone);
        $keys = array_keys($this->valuesOf($phone));
        sort($keys);
        $this->assertSame(['Description', 'Link'], $keys);
        $this->assertSame('+64 21 123', $this->valuesOf($phone)['Link']);
        $internal = $this->validate('editor-internal-link', [
            'PageID' => $page->ID,
            'Description' => 'Go',
            'TargetBlank' => false,
        ]);
        $this->assertStatus(200, $internal);
        $values = $this->valuesOf($internal);
        $keys = array_keys($values);
        sort($keys);
        $this->assertSame(['Description', 'PageID', 'TargetBlank'], $keys);
        $this->assertSame($page->ID, (int) $values['PageID']);
        $this->assertSame('Go', $values['Description']);
        $this->assertFalse((bool) $values['TargetBlank']);
    }

    public static function provideTheExternalLinkRefusesAValueThatIsNotAnAbsoluteHttpUrl(): array
    {
        return [
            'https with query and fragment' => ['link' => 'https://example.com/a?b=1#c', 'isValid' => true],
            'http' => ['link' => 'http://example.com', 'isValid' => true],
            'javascript' => ['link' => 'javascript:alert(1)', 'isValid' => false],
            'ftp' => ['link' => 'ftp://example.com/file.txt', 'isValid' => false],
            'relative path' => ['link' => '/about-us', 'isValid' => false],
            'bare host' => ['link' => 'example.com', 'isValid' => false],
            'mailto' => ['link' => 'mailto:someone@example.com', 'isValid' => false],
            'no host' => ['link' => 'http://', 'isValid' => false],
        ];
    }

    #[DataProvider('provideTheExternalLinkRefusesAValueThatIsNotAnAbsoluteHttpUrl')]
    public function testTheExternalLinkRefusesAValueThatIsNotAnAbsoluteHttpUrl(string $link, bool $isValid): void
    {
        $this->actAs('editor');
        $response = $this->validate('editor-external-link', ['Link' => $link]);
        if ($isValid) {
            $this->assertStatus(200, $response);
            $this->assertSame($link, $this->valuesOf($response)['Link']);
        } else {
            $this->assertSingleError(422, 'validation_failed', $response, 'Link');
        }
    }

    public function testAnInvalidFieldValueIsUnprocessableOnTheFieldTheValidatorNames(): void
    {
        $this->actAs('editor');
        $this->assertSingleError(422, 'validation_failed', $this->validate('editor-email-link', ['Link' => 'not-an-email']), 'Link');
        $response = $this->validate('editor-email-link', ['Link' => 'someone@example.com', 'Subject' => 'Hi']);
        $this->assertStatus(200, $response);
        $this->assertSame('someone@example.com', $this->valuesOf($response)['Link']);
        $this->assertSame('Hi', $this->valuesOf($response)['Subject']);
    }

    public function testRequireLinkTextMakesTextRequired(): void
    {
        $this->actAs('editor');
        $context = ['requireLinkText' => 1];
        $this->assertSingleError(422, 'validation_failed', $this->validate('editor-phone-link', ['Link' => '+64 21 123'], $context), 'Text');
        $this->assertSingleError(422, 'validation_failed', $this->validate('editor-phone-link', ['Link' => '+64 21 123', 'Text' => ''], $context), 'Text');
        $response = $this->validate('editor-phone-link', ['Link' => '+64 21 123', 'Text' => 'Call us'], $context);
        $this->assertStatus(200, $response);
        $this->assertSame('Call us', $this->valuesOf($response)['Text']);
        $keys = array_keys($this->valuesOf($response));
        sort($keys);
        $this->assertSame(['Description', 'Link', 'Text'], $keys);
    }

    public function testAKeyThatIsNotADataFieldIsNotWritable(): void
    {
        $this->actAs('editor');
        $this->assertSingleError(
            422,
            'field_not_writable',
            $this->validate('editor-external-link', ['Link' => 'https://example.com', 'Bogus' => 'x']),
            'Bogus'
        );
        $this->assertSingleError(
            422,
            'field_not_writable',
            $this->validate('editor-external-link', ['Link' => 'https://example.com', 'Text' => 'Hi']),
            'Text'
        );
    }

    public static function provideABodyThatIsNotAJsonObjectIsInvalidJson(): array
    {
        return [
            'list' => ['body' => []],
            'string' => ['body' => 'Link'],
        ];
    }

    #[DataProvider('provideABodyThatIsNotAJsonObjectIsInvalidJson')]
    public function testABodyThatIsNotAJsonObjectIsInvalidJson(array|string $body): void
    {
        $this->actAs('editor');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest(
            'POST',
            RecordlessFormsTest::BASE . 'editor-external-link:validate',
            'form-values',
            $body,
            ['X-SecurityID' => 'jig-token']
        );
        $this->assertSingleError(400, 'invalid_json', $response);
    }

    public function testAUserWithNoCmsAccessIsForbiddenOnBothRoutes(): void
    {
        $this->actAs('no-permissions');
        $this->assertSingleError(403, 'forbidden', $this->schemaOf('editor-external-link'));
        $this->assertSingleError(403, 'forbidden', $this->validate('editor-external-link', ['Link' => 'https://example.com']));
    }

    public function testAnyOneCmsAccessCodeIsEnough(): void
    {
        $member = Member::create(['Email' => 'security-only@example.com']);
        $member->write();
        $group = Group::create(['Title' => 'Security only']);
        $group->write();
        Permission::grant($group->ID, 'CMS_ACCESS_SecurityAdmin');
        $group->Members()->add($member);
        $this->logInAs($member);
        $this->assertStatus(200, $this->schemaOf('editor-external-link'));
        $this->assertStatus(200, $this->validate('editor-external-link', ['Link' => 'https://example.com']));
    }

    public function testAnAnonymousRequestIsUnauthenticatedOnBothRoutes(): void
    {
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'unauthenticated', $this->schemaOf('editor-external-link'));
        $this->assertSingleError(401, 'unauthenticated', $this->validate('editor-external-link', ['Link' => 'https://example.com']));
    }

    public function testValidateNeedsTheSecurityIdHeader(): void
    {
        $this->actAs('editor');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest(
            'POST',
            RecordlessFormsTest::BASE . 'editor-external-link:validate',
            'form-values',
            ['Link' => 'https://example.com']
        );
        $error = $this->assertSingleError(403, 'invalid_csrf_token', $response);
        $this->assertSame('invalid_csrf_token', $error['code']);
    }
}
