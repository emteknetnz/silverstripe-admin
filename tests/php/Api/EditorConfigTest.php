<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiToken;
use SilverStripe\Admin\Tests\Api\EditorConfigTest\LinkMenuConfig;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\CMS\Model\VirtualPage;
use SilverStripe\Core\Manifest\ModuleLoader;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField_Readonly;
use SilverStripe\Forms\HTMLEditor\TextAreaConfig;
use SilverStripe\Security\Member;
use SilverStripe\TinyMCE\TinyMCEConfig;

class EditorConfigTest extends PageApiTestCase
{
    private const TEST_CONFIGS = ['editor-test', 'editor-test-menu', 'editor-test-text', 'editor-test-before'];

    private string $editorIdentifier = '';

    protected function setUp(): void
    {
        parent::setUp();
        $this->editorIdentifier = HTMLEditorConfig::get_active_identifier();
    }

    protected function tearDown(): void
    {
        HTMLEditorConfig::set_active_identifier($this->editorIdentifier);
        foreach (EditorConfigTest::TEST_CONFIGS as $identifier) {
            HTMLEditorConfig::set_config($identifier);
        }
        parent::tearDown();
    }

    private function registerConfig(string $identifier, HTMLEditorConfig $config): HTMLEditorConfig
    {
        $config->setOption('priority', 10);
        HTMLEditorConfig::set_config($identifier, $config);
        return $config;
    }

    private function editorMember(): Member
    {
        $this->actAs('editor');
        return Member::get()->find('Email', 'jig-editor@example.com');
    }

    private function nameOnEditorGroup(string $identifier): void
    {
        $group = $this->editorMember()->Groups()->first();
        $group->HtmlEditorConfig = $identifier;
        $group->write();
    }

    private function schemaOf(SiteTree $page): array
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

    private function contentField(array $fields): ?array
    {
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === 'Content' && !array_key_exists('children', $field)) {
                return $field;
            }
            $found = $this->contentField($field['children'] ?? []);
            if ($found) {
                return $found;
            }
        }
        return null;
    }

    private function optionsOf(array $answer): array
    {
        $data = $this->contentState($answer)['data'];
        $this->assertArrayHasKey('data-config', $data['attributes']);
        return json_decode($data['attributes']['data-config'], true);
    }

    public function testContentStateHoldsTheTinyMceOptionsOfTheCmsConfig(): void
    {
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $this->actAs('administrator');
        $answer = $this->schemaOf($page);
        $entry = $this->contentState($answer);
        $this->assertSame('<p>Hello</p>', $entry['value']);
        $this->assertSame('tinyMCE', $entry['data']['attributes']['data-editor']);
        $this->assertArrayNotHasKey('editorjs', $entry['data']);
        $this->assertArrayNotHasKey('data-config', $this->contentField($answer['schema']['fields'])['attributes']);
        $options = $this->optionsOf($answer);
        $this->assertSame('cms', $options['editorIdentifier']);
        $this->assertSame(
            ModuleLoader::getModule('silverstripe/htmleditor-tinymce')->getResource('client/dist/tinymce')->getURL(),
            $options['baseURL']
        );
        $this->assertSame('auto', $options['height']);
        $this->assertSame('400px', $options['row_height']);
        $this->assertArrayHasKey('lists', $options['external_plugins']);
        $this->assertSame([], array_filter(
            array_keys($options['external_plugins']),
            fn (string $name) => str_starts_with($name, 'ss')
        ));
        $this->assertSame(
            'searchreplace | sslink anchor ssmedia ssembed inserttable | cell row column deletetable',
            $options['contextmenu']
        );
        $buttons = explode(' ', implode(' ', $options['toolbar']));
        $this->assertContains('sslink', $buttons);
        $this->assertContains('ssmedia', $buttons);
        $this->assertContains('ssembed', $buttons);
    }

    public function testTheSchemaNamesTheEditorFileForContent(): void
    {
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $this->actAs('administrator');
        $field = $this->contentField($this->schemaOf($page)['schema']['fields']);
        $this->assertSame(HTMLEditorField::class, $field['fieldClass']);
        $this->assertMatchesRegularExpression(
            '#/htmleditor-tinymce/client/dist/esm/fields/HtmlEditorField\.js(\?h=[0-9a-f]{12})?$#',
            (string) ($field['componentFile'] ?? '')
        );
    }

    public function testContentStateHoldsTheDefaultLinkMenuInOrder(): void
    {
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $this->actAs('administrator');
        $data = $this->contentState($this->schemaOf($page))['data'];
        $this->assertArrayHasKey('linkMenu', $data);
        $this->assertSame([
            ['name' => 'internal', 'title' => 'Page on this site', 'form' => 'editor-internal-link'],
            ['name' => 'external', 'title' => 'Link to external URL', 'form' => 'editor-external-link'],
            ['name' => 'anchor', 'title' => 'Anchor on a page', 'form' => 'editor-anchor-link'],
            ['name' => 'email', 'title' => 'Link to email address', 'form' => 'editor-email-link'],
            ['name' => 'phone', 'title' => 'Link to phone number', 'form' => 'editor-phone-link'],
            [
                'name' => 'file',
                'title' => 'Link to a file',
                'component' => 'SilverStripe\AssetAdmin\Forms\FileLinkFormFactory',
            ],
        ], $data['linkMenu']);
        $this->assertSame('Page on this site', _t(TinyMCEConfig::class . '.LINK_INTERNAL', 'missing'));
        $this->assertSame('Link to external URL', _t(TinyMCEConfig::class . '.LINK_EXTERNAL', 'missing'));
        $this->assertSame('Anchor on a page', _t(TinyMCEConfig::class . '.LINK_ANCHOR', 'missing'));
        $this->assertSame('Link to email address', _t(TinyMCEConfig::class . '.LINK_EMAIL', 'missing'));
        $this->assertSame('Link to phone number', _t(TinyMCEConfig::class . '.LINK_PHONE', 'missing'));
    }

    public function testAnExtensionAddsALinkMenuItemAfterTheDefaultOnes(): void
    {
        $this->registerConfig('editor-test-menu', new LinkMenuConfig());
        $this->nameOnEditorGroup('editor-test-menu');
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $data = $this->contentState($this->schemaOf($page))['data'];
        $this->assertArrayHasKey('linkMenu', $data);
        $this->assertCount(7, $data['linkMenu']);
        $this->assertSame(
            ['internal', 'external', 'anchor', 'email', 'phone', 'file', 'custom'],
            array_column($data['linkMenu'], 'name')
        );
        $this->assertSame(['name' => 'custom', 'title' => 'Custom link', 'form' => 'my-custom-link'], $data['linkMenu'][6]);
        $this->assertNotContains('custom', array_column((new TinyMCEConfig())->getLinkMenu(), 'name'));
    }

    public static function provideApiUsesTheConfigOfTheUsersGroup(): array
    {
        return [
            'group names a config' => [
                'groupNames' => 'editor-test',
                'expected' => 'editor-test',
            ],
            'group names none' => [
                'groupNames' => null,
                'expected' => 'cms',
            ],
        ];
    }

    #[DataProvider('provideApiUsesTheConfigOfTheUsersGroup')]
    public function testApiUsesTheConfigOfTheUsersGroup(?string $groupNames, string $expected): void
    {
        $this->registerConfig('editor-test', new TinyMCEConfig());
        $this->actAs('editor');
        if ($groupNames !== null) {
            $this->nameOnEditorGroup($groupNames);
        }
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $this->assertSame($expected, $this->optionsOf($this->schemaOf($page))['editorIdentifier']);
    }

    public static function provideActiveIdentifierIsPutBackAfterARequest(): array
    {
        return [
            'answered' => [
                'pageExists' => true,
                'status' => 200,
            ],
            'refused' => [
                'pageExists' => false,
                'status' => 404,
            ],
        ];
    }

    #[DataProvider('provideActiveIdentifierIsPutBackAfterARequest')]
    public function testActiveIdentifierIsPutBackAfterARequest(bool $pageExists, int $status): void
    {
        $this->registerConfig('editor-test', new TinyMCEConfig());
        $this->nameOnEditorGroup('editor-test');
        $page = $pageExists ? $this->createPage('Home') : 999999;
        HTMLEditorConfig::set_active_identifier('editor-test-before');
        $response = $this->send('GET', $this->pageUrl($page, '/schema'), null, 'form-schema');
        $this->assertStatus($status, $response);
        $this->assertSame('editor-test-before', HTMLEditorConfig::get_active_identifier());
    }

    public function testATokenRequestUsesTheConfigOfTheTokenOwnersGroup(): void
    {
        $this->registerConfig('editor-test', new TinyMCEConfig());
        $this->nameOnEditorGroup('editor-test');
        [, $token] = ApiToken::createForMember($this->editorMember(), 'editor-config', 3600);
        $this->actAs('administrator');
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        HTMLEditorConfig::set_active_identifier('editor-test-before');
        $response = $this->apiRequest(
            'GET',
            $this->pageUrl($page, '/schema'),
            'form-schema',
            null,
            ['Authorization' => "Bearer $token"]
        );
        $this->assertStatus(200, $response);
        $this->assertSame('editor-test', $this->optionsOf($this->decode($response))['editorIdentifier']);
        $this->assertSame('editor-test-before', HTMLEditorConfig::get_active_identifier());
    }

    public function testATextAreaConfigSendsNoTinyMceOptionsAndNoLinkMenu(): void
    {
        $this->registerConfig('editor-test-text', new TextAreaConfig());
        $this->nameOnEditorGroup('editor-test-text');
        $page = $this->createPage('Home', 0, \Page::class, ['Content' => '<p>Hello</p>']);
        $data = $this->contentState($this->schemaOf($page))['data'];
        $this->assertEquals(['attributes' => ['data-editor' => 'textarea', 'rows' => 20]], $data);
    }

    public function testAPatchCleansTheHtmlWithTheRulesOfTheGroupsConfig(): void
    {
        $config = $this->registerConfig('editor-test', new TinyMCEConfig());
        $config->setElementRulesFromArray(['p' => true]);
        $this->nameOnEditorGroup('editor-test');
        $page = $this->createPage('Home');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => '<p>a</p><h2>b</h2>']);
        $this->assertStatus(200, $response);
        $this->assertSame('<p>a</p>b', $this->decode($response)['Content']);
        $this->assertSame('<p>a</p>b', $this->storedDraft($page->ID)->Content);
    }

    public static function provideReadOnlyContentIsServedAsHtml(): array
    {
        $html = '<p>Hello <strong>world</strong> <a href="[sitetree_link,id=%d]">link</a></p>';
        return [
            'page the user may not edit' => [
                'content' => $html,
                'isVirtual' => false,
                'expected' => $html,
            ],
            'the same with no content' => [
                'content' => null,
                'isVirtual' => false,
                'expected' => '',
            ],
            'virtual page' => [
                'content' => $html,
                'isVirtual' => true,
                'expected' => $html,
            ],
        ];
    }

    #[DataProvider('provideReadOnlyContentIsServedAsHtml')]
    public function testReadOnlyContentIsServedAsHtml(?string $content, bool $isVirtual, string $expected): void
    {
        // A link to a page that does not exist gains a class on write, so the link names a real page
        $targetID = $this->createPage('Target')->ID;
        $content = $content === null ? null : sprintf($content, $targetID);
        $expected = $expected === '' ? '' : sprintf($expected, $targetID);
        $page = $this->createPage('Source', 0, \Page::class, $content === null ? [] : ['Content' => $content]);
        if ($isVirtual) {
            $page = $this->createPage('Copy', 0, VirtualPage::class, ['CopyContentFromID' => $page->ID]);
            $this->actAs('administrator');
        } else {
            $this->setSiteConfig('Anyone', 'OnlyTheseUsers');
            $this->actAs('viewer');
        }
        $answer = $this->schemaOf($page);
        $entry = $this->contentState($answer);
        $this->assertSame(['html' => $expected], $entry['value']);
        $this->assertArrayNotHasKey('linkMenu', $entry['data'] ?? []);
        $this->assertArrayNotHasKey('editorjs', $entry['data'] ?? []);
        $field = $this->contentField($answer['schema']['fields']);
        $this->assertSame(HTMLEditorField_Readonly::class, $field['fieldClass']);
        $this->assertMatchesRegularExpression(
            '#/client/dist/esm/fields/HtmlReadonlyField\.js(\?h=[0-9a-f]{12})?$#',
            (string) ($field['componentFile'] ?? '')
        );
        $response = $this->send('GET', $this->pageUrl($page));
        $this->assertStatus(200, $response);
        if ($content !== null) {
            $this->assertSame($content, $this->decode($response)['Content']);
        }
    }

    public function testAPatchKeepsShortCodesAndDropsAScript(): void
    {
        $target = $this->createPage('Target');
        $page = $this->createPage('Home');
        $kept = '<p>[image src="/a.jpg" id="999" width="10"]</p>'
            . '<p>[embed url="https://example.com/v"]https://example.com/v[/embed]</p>'
            . '<p><a href="[sitetree_link,id=' . $target->ID . ']">x</a></p>';
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => $kept . '<script>alert(1)</script>']);
        $this->assertStatus(200, $response);
        $this->assertSame($kept, $this->decode($response)['Content']);
        $this->assertSame($kept, $this->storedDraft($page->ID)->Content);
    }
}
