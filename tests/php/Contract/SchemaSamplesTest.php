<?php

namespace SilverStripe\Admin\Tests\Contract;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Dev\SapphireTest;
use stdClass;

class SchemaSamplesTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const SCHEMA_NAMES = ['error', 'paged-list', 'type-list', 'plain-list', 'batch-operation-result', 'list-batch-result', 'relation-batch-result', 'tree-node', 'tree-children', 'ss-boot', 'api-root', 'menu', 'form-schema', 'record', 'sudo-mode', 'candidate-list', 'password-strength', 'list-item', 'api-token', 'api-token-list', 'url-segment', 'anchor-list', 'version-list', 'archive-list', 'archive-restore', 'login-session-list', 'usage-list', 'report-detail', 'report-rows', 'form-values', 'removed-record', 'file-content', 'delete-question'];

    private const VALID_PATTERN = '/^valid\.[a-z0-9-]+\.json$/';

    private const INVALID_PATTERN = '/^invalid\.[A-Za-z]+\.[a-z0-9-]+\.json$/';

    private const DRAFT = 'https://json-schema.org/draft/2020-12/schema';

    private const ID_PREFIX = 'https://schemas.silverstripe.org/admin/contract/';

    public static function provideSchemaHasFileAndSamples(): array
    {
        $rows = [];
        foreach (self::SCHEMA_NAMES as $name) {
            $rows[$name] = ['name' => $name];
        }
        return $rows;
    }

    #[DataProvider('provideSchemaHasFileAndSamples')]
    public function testSchemaHasFileAndSamples(string $name): void
    {
        $this->assertFileExists(self::getSchemaDir() . "/$name.schema.json");
        $files = self::listSampleFiles($name);
        $this->assertNotEmpty(preg_grep(self::VALID_PATTERN, $files));
        $this->assertNotEmpty(preg_grep(self::INVALID_PATTERN, $files));
        foreach ($files as $file) {
            $this->assertSame(
                1,
                preg_match(self::VALID_PATTERN, $file) + preg_match(self::INVALID_PATTERN, $file)
            );
        }
    }

    public function testNoSchemaFileIsUnlisted(): void
    {
        $names = self::listSchemaNames();
        $this->assertContains('common', $names);
        $listed = array_values(array_diff($names, ['common']));
        sort($listed);
        $expected = self::SCHEMA_NAMES;
        sort($expected);
        $this->assertSame($expected, $listed);
    }

    public function testSchemaFilesDeclareDraftAndId(): void
    {
        $names = self::listSchemaNames();
        $this->assertNotEmpty($names);
        foreach ($names as $name) {
            $schema = json_decode(file_get_contents(self::getSchemaDir() . "/$name.schema.json"), true);
            $this->assertSame(self::DRAFT, $schema['$schema']);
            $this->assertSame(self::ID_PREFIX . "$name.schema.json", $schema['$id']);
        }
    }

    public function testEveryListedSchemaCompiles(): void
    {
        $validator = new ContractValidator();
        $schemaNames = $validator->getSchemaNames();
        $this->assertNotContains('common', $schemaNames);
        foreach (self::SCHEMA_NAMES as $name) {
            $this->assertContains($name, $schemaNames);
            $this->assertIsArray($validator->validate(new stdClass(), $name));
        }
    }

    public static function provideSample(): array
    {
        $rows = [];
        foreach (self::SCHEMA_NAMES as $name) {
            foreach (self::listSampleFiles($name) as $file) {
                $rows["$name/$file"] = [
                    'name' => $name,
                    'file' => $file,
                ];
            }
        }
        return $rows;
    }

    #[DataProvider('provideSample')]
    public function testSample(string $name, string $file): void
    {
        $json = file_get_contents(self::getSamplesDir() . "/$name/$file");
        $result = (new ContractValidator())->validate($json, $name);
        if (preg_match(self::VALID_PATTERN, $file)) {
            $this->assertSame([], $result);
            return;
        }
        $keyword = explode('.', $file)[1];
        $this->assertNotEmpty($result);
        $this->assertContains($keyword, array_column($result, 'keyword'));
        foreach ($result as $error) {
            $this->assertSame(['path', 'keyword', 'message'], array_keys($error));
            foreach ($error as $value) {
                $this->assertIsString($value);
                $this->assertNotSame('', $value);
            }
            $this->assertStringStartsWith('/', $error['path']);
        }
    }

    public static function provideApiRootInvalidSample(): array
    {
        return [
            'can key' => [
                'file' => 'invalid.additionalProperties.can-edit-key.json',
                'expected' => [['additionalProperties', '/modules/cms/resources/pages/can']],
            ],
            'config api url' => [
                'file' => 'invalid.additionalProperties.config-api-url.json',
                'expected' => [['additionalProperties', '/config']],
            ],
            'collection operation missing needs body' => [
                'file' => 'invalid.required.collection-operation-missing-needs-body.json',
                'expected' => [['required', '/modules/cms/resources/pages/collectionOperations/0']],
            ],
            'resource missing versioned' => [
                'file' => 'invalid.required.resource-missing-versioned.json',
                'expected' => [['required', '/modules/cms/resources/pages']],
            ],
            'column missing title' => [
                'file' => 'invalid.required.column-missing-title.json',
                'expected' => [['required', '/modules/cms/resources/pages/columns/0']],
            ],
            'column missing sortable' => [
                'file' => 'invalid.required.column-missing-sortable.json',
                'expected' => [['required', '/modules/cms/resources/pages/columns/0']],
            ],
            'config missing member' => [
                'file' => 'invalid.required.config-missing-member.json',
                'expected' => [['required', '/config']],
            ],
            'config missing logout url' => [
                'file' => 'invalid.required.config-missing-logout-url.json',
                'expected' => [['required', '/config']],
            ],
            'config missing site name' => [
                'file' => 'invalid.required.config-missing-site-name.json',
                'expected' => [['required', '/config']],
            ],
            'site name not string' => [
                'file' => 'invalid.type.site-name-not-string.json',
                'expected' => [['type', '/config/siteName']],
            ],
            'member missing id' => [
                'file' => 'invalid.required.member-missing-id.json',
                'expected' => [['required', '/config/member']],
            ],
            'member missing name' => [
                'file' => 'invalid.required.member-missing-name.json',
                'expected' => [['required', '/config/member']],
            ],
            'resource missing extensions' => [
                'file' => 'invalid.required.resource-missing-extensions.json',
                'expected' => [['required', '/modules/cms/resources/pages']],
            ],
        ];
    }

    #[DataProvider('provideApiRootInvalidSample')]
    public function testApiRootInvalidSample(string $file, array $expected): void
    {
        $json = file_get_contents(self::getSamplesDir() . "/api-root/$file");
        $result = (new ContractValidator())->validate($json, 'api-root');
        $this->assertSame($expected, array_map(fn (array $error) => [$error['keyword'], $error['path']], $result));
    }

    public function testMenuResourceMissingModuleSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/menu/invalid.required.resource-missing-module.json');
        $result = (new ContractValidator())->validate($json, 'menu');
        $this->assertSame(
            [['required', '/items/0/resources/0']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testMenuResourceMissingSingularSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/menu/invalid.required.resource-missing-singular.json');
        $result = (new ContractValidator())->validate($json, 'menu');
        $this->assertSame(
            [['required', '/items/0/resources/0']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testRecordMissingTitleSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/record/invalid.required.missing-title.json');
        $result = (new ContractValidator())->validate($json, 'record');
        $this->assertSame(
            [['required', '/meta']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testFormSchemaFieldMissingFieldClassSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/form-schema/invalid.required.field-missing-field-class.json');
        $result = (new ContractValidator())->validate($json, 'form-schema');
        $this->assertSame(
            [['required', '/schema/fields/0']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testFormSchemaRelationMissingEditableSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/form-schema/invalid.required.editable-missing.json');
        $result = (new ContractValidator())->validate($json, 'form-schema');
        $this->assertSame(
            [['required', '/schema/fields/0/data/relation']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testFormSchemaRelationMissingForeignKeySample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/form-schema/invalid.required.relation-missing-foreign-key.json');
        $result = (new ContractValidator())->validate($json, 'form-schema');
        $this->assertSame(
            [['required', '/schema/fields/0/data/relation']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public function testFormSchemaRelationMissingVersionedSample(): void
    {
        $json = file_get_contents(self::getSamplesDir() . '/form-schema/invalid.required.relation-missing-versioned.json');
        $result = (new ContractValidator())->validate($json, 'form-schema');
        $this->assertSame(
            [['required', '/schema/fields/0/data/relation']],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public static function provideFormSchemaPasswordEntryInvalidSample(): array
    {
        return [
            'extra key in data' => [
                'file' => 'invalid.additionalProperties.password-entry-data-extra-key.json',
                'keyword' => 'additionalProperties',
                'path' => '/schema/fields/0/data',
            ],
            'extra key in password' => [
                'file' => 'invalid.additionalProperties.password-entry-password-extra-key.json',
                'keyword' => 'additionalProperties',
                'path' => '/schema/fields/0/data/password',
            ],
            'resource key in helper' => [
                'file' => 'invalid.additionalProperties.password-entry-helper-resource.json',
                'keyword' => 'additionalProperties',
                'path' => '/schema/fields/0/data/helper',
            ],
            'extra key in a plain field helper' => [
                'file' => 'invalid.additionalProperties.helper-extra-key.json',
                'keyword' => 'additionalProperties',
                'path' => '/schema/fields/0/data/helper',
            ],
            'other helper operation' => [
                'file' => 'invalid.const.password-entry-helper-operation.json',
                'keyword' => 'const',
                'path' => '/schema/fields/0/data/helper/operation',
            ],
        ];
    }

    #[DataProvider('provideFormSchemaPasswordEntryInvalidSample')]
    public function testFormSchemaPasswordEntryInvalidSample(string $file, string $keyword, string $path): void
    {
        $json = file_get_contents(self::getSamplesDir() . "/form-schema/$file");
        $result = (new ContractValidator())->validate($json, 'form-schema');
        $this->assertContains(
            [$keyword, $path],
            array_map(fn (array $error) => [$error['keyword'], $error['path']], $result)
        );
    }

    public static function provideRemovedRecordSchemaTakesOnlyAnIntegerId(): array
    {
        return [
            'valid' => [
                'json' => '{"id": 12}',
                'keyword' => null,
            ],
            'extra key' => [
                'json' => '{"id": 12, "Title": "x"}',
                'keyword' => 'additionalProperties',
            ],
            'missing id' => [
                'json' => '{}',
                'keyword' => 'required',
            ],
            'string id' => [
                'json' => '{"id": "12"}',
                'keyword' => 'type',
            ],
        ];
    }

    #[DataProvider('provideRemovedRecordSchemaTakesOnlyAnIntegerId')]
    public function testRemovedRecordSchemaTakesOnlyAnIntegerId(string $json, ?string $keyword): void
    {
        $result = (new ContractValidator())->validate($json, 'removed-record');
        if ($keyword === null) {
            $this->assertSame([], $result);
            return;
        }
        $this->assertNotEmpty($result);
        $this->assertContains($keyword, array_column($result, 'keyword'));
    }

    private static function getSchemaDir(): string
    {
        return __DIR__ . '/../../../contract';
    }

    private static function getSamplesDir(): string
    {
        return __DIR__ . '/../../contract/samples';
    }

    private static function listSampleFiles(string $name): array
    {
        $dir = self::getSamplesDir() . "/$name";
        return is_dir($dir) ? array_values(array_diff(scandir($dir), ['.', '..'])) : [];
    }

    private static function listSchemaNames(): array
    {
        $names = [];
        foreach (glob(self::getSchemaDir() . '/*.schema.json') as $path) {
            $names[] = basename($path, '.schema.json');
        }
        return $names;
    }
}
