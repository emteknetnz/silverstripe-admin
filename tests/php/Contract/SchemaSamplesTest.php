<?php

namespace SilverStripe\Admin\Tests\Contract;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Dev\SapphireTest;
use stdClass;

class SchemaSamplesTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const SCHEMA_NAMES = ['error', 'paged-list', 'type-list', 'plain-list', 'job', 'batch-action-result', 'list-batch-result', 'tree-node', 'tree-children', 'ss-boot', 'api-root', 'menu', 'form-schema', 'record', 'sudo-mode', 'candidate-list', 'password-strength', 'list-item', 'api-token', 'api-token-list', 'url-segment', 'anchor-list', 'version-list', 'archive-list', 'archive-restore', 'login-session-list', 'usage-list', 'report-detail', 'report-rows', 'form-values'];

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
