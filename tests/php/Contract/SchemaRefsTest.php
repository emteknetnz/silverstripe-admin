<?php

namespace SilverStripe\Admin\Tests\Contract;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Dev\SapphireTest;

class SchemaRefsTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const FILE_REF_PATTERN = '/^([a-z0-9-]+\.schema\.json)(?:#(.*))?$/';

    public static function provideSchemaRefsResolve(): array
    {
        $rows = [];
        foreach (glob(self::getSchemaDir() . '/*.schema.json') as $path) {
            $file = basename($path);
            $rows[$file] = ['schemaFile' => $file];
        }
        return $rows;
    }

    #[DataProvider('provideSchemaRefsResolve')]
    public function testSchemaRefsResolve(string $schemaFile): void
    {
        $broken = SchemaRefsTest::findBrokenRefs(self::getSchemaDir(), $schemaFile);
        $this->assertSame([], $broken);
    }

    public function testProviderListsEverySchema(): void
    {
        $keys = array_keys(SchemaRefsTest::provideSchemaRefsResolve());
        $expected = array_map('basename', glob(self::getSchemaDir() . '/*.schema.json'));
        sort($keys);
        sort($expected);
        $this->assertNotEmpty($keys);
        $this->assertSame($expected, $keys);
    }

    public function testBrokenRefsAreReported(): void
    {
        $refs = [
            'p1' => '#/$defs/ok',
            'p2' => '#/$defs/missing',
            'p3' => 'b.schema.json',
            'p4' => 'b.schema.json#/$defs/gone',
            'p5' => 'c.schema.json#/$defs/ok',
            'p6' => 'https://example.com/x.schema.json',
        ];
        $properties = [];
        foreach ($refs as $name => $ref) {
            $properties[$name] = ['$ref' => $ref];
        }
        $broken = self::findBrokenRefsInTemporaryFolder(
            [
                'a.schema.json' => ['$defs' => ['ok' => ['type' => 'string']], 'properties' => $properties],
                'b.schema.json' => ['$defs' => ['there' => ['type' => 'integer']]],
            ]
        );
        $this->assertSame(['#/$defs/missing', 'b.schema.json#/$defs/gone', 'c.schema.json#/$defs/ok', 'https://example.com/x.schema.json'], $broken);
    }

    public function testEscapedSegmentsArraySteps(): void
    {
        $refs = ['#/$defs/a~1b', '#/$defs/c~0d', '#/allOf/0', 'b.schema.json#/$defs/e~1f', '#/$defs/a/b'];
        $broken = self::findBrokenRefsInTemporaryFolder(
            [
                'a.schema.json' => [
                    '$defs' => ['a/b' => ['type' => 'string'], 'c~d' => ['type' => 'string']],
                    'allOf' => [['type' => 'object']],
                    'properties' => ['x' => ['items' => ['anyOf' => array_map(fn (string $ref) => ['$ref' => $ref], $refs)]]],
                ],
                'b.schema.json' => ['$defs' => ['e/f' => ['type' => 'integer']]],
            ]
        );
        $this->assertSame(['#/$defs/a/b'], $broken);
    }

    public static function findBrokenRefs(string $folder, string $schemaFile): array
    {
        $document = self::readSchema($folder, $schemaFile);
        $broken = [];
        foreach (self::collectRefs($document) as $ref) {
            if (!self::isResolvable($folder, $document, $ref)) {
                $broken[] = $ref;
            }
        }
        return $broken;
    }

    private static function findBrokenRefsInTemporaryFolder(array $schemas): array
    {
        $folder = sys_get_temp_dir() . '/schema-refs-' . uniqid('', true);
        mkdir($folder);
        try {
            foreach ($schemas as $file => $schema) {
                file_put_contents("$folder/$file", json_encode($schema));
            }
            return SchemaRefsTest::findBrokenRefs($folder, 'a.schema.json');
        } finally {
            array_map('unlink', glob("$folder/*"));
            rmdir($folder);
        }
    }

    private static function getSchemaDir(): string
    {
        return __DIR__ . '/../../../contract';
    }

    private static function readSchema(string $folder, string $file): ?array
    {
        $path = "$folder/$file";
        if (!is_file($path)) {
            return null;
        }
        $decoded = json_decode(file_get_contents($path), true);
        return is_array($decoded) ? $decoded : null;
    }

    private static function collectRefs(mixed $node): array
    {
        $refs = [];
        if (!is_array($node)) {
            return $refs;
        }
        foreach ($node as $key => $value) {
            if ($key === '$ref' && is_string($value)) {
                $refs[] = $value;
            } else {
                array_push($refs, ...self::collectRefs($value));
            }
        }
        return $refs;
    }

    private static function isResolvable(string $folder, ?array $document, string $ref): bool
    {
        if (str_starts_with($ref, '#')) {
            return self::resolvePointer($document, substr($ref, 1));
        }
        if (!preg_match(SchemaRefsTest::FILE_REF_PATTERN, $ref, $matches)) {
            return false;
        }
        $target = self::readSchema($folder, $matches[1]);
        return $target !== null && self::resolvePointer($target, $matches[2] ?? '');
    }

    private static function resolvePointer(?array $document, string $pointer): bool
    {
        if ($document === null) {
            return false;
        }
        if ($pointer === '') {
            return true;
        }
        if ($pointer[0] !== '/') {
            return false;
        }
        $current = $document;
        foreach (explode('/', substr($pointer, 1)) as $segment) {
            $key = str_replace(['~1', '~0'], ['/', '~'], $segment);
            if (!is_array($current) || !array_key_exists($key, $current)) {
                return false;
            }
            $current = $current[$key];
        }
        return true;
    }
}
