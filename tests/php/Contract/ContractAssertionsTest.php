<?php

namespace SilverStripe\Admin\Tests\Contract;

use LogicException;
use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Core\Environment;
use SilverStripe\Dev\SapphireTest;

class ContractAssertionsTest extends SapphireTest
{
    use ContractAssertions;

    protected $usesDatabase = false;

    private const VALID_JSON = '{"status":"error","errors":[{"type":"error","code":"field_not_writable","value":"Not writable.","field":"Nope"}]}';

    private const MISSING_CODE_JSON = '{"status":"error","errors":[{"type":"error","value":"Not found."}]}';

    public function testValidDocumentPasses(): void
    {
        $data = json_decode(self::VALID_JSON, true);
        $this->assertMatchesContract($data, 'error');
        $this->assertSame([], (new ContractValidator())->validate($data, 'error'));
    }

    public static function provideAssertMatchesContractFails(): array
    {
        return [
            'missing key in a nested item' => [
                'data' => json_decode(self::MISSING_CODE_JSON, true),
                'expectedLines' => ['/errors/0 [required] The required properties (code) are missing'],
            ],
            'missing keys at the root' => [
                'data' => '{}',
                'expectedLines' => ['/ [required] The required properties (status, errors) are missing'],
            ],
            'two errors are both reported' => [
                'data' => [
                    'status' => 'error',
                    'errors' => [['type' => 'error', 'code' => '', 'value' => 'x']],
                    'extra' => 1,
                ],
                'expectedLines' => [
                    '/errors/0/code [minLength] Minimum string length is 1, found 0',
                    '/ [additionalProperties] Additional object properties are not allowed: extra',
                ],
            ],
        ];
    }

    #[DataProvider('provideAssertMatchesContractFails')]
    public function testAssertMatchesContractFails(mixed $data, array $expectedLines): void
    {
        try {
            $this->assertMatchesContract($data, 'error');
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('Data does not match contract schema "error":', $e->getMessage());
            $lines = array_map('trim', explode("\n", $e->getMessage()));
            foreach ($expectedLines as $expectedLine) {
                $this->assertContains($expectedLine, $lines);
            }
            return;
        }
        $this->fail('Expected an AssertionFailedError');
    }

    public static function provideUnknownSchemaThrows(): array
    {
        return [
            'assertMatchesContract' => ['viaTrait' => true],
            'ContractValidator::validate' => ['viaTrait' => false],
        ];
    }

    #[DataProvider('provideUnknownSchemaThrows')]
    public function testUnknownSchemaThrows(bool $viaTrait): void
    {
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('no-such-schema');
        $data = ['status' => 'error'];
        if ($viaTrait) {
            $this->assertMatchesContract($data, 'no-such-schema');
        } else {
            (new ContractValidator())->validate($data, 'no-such-schema');
        }
    }

    public static function provideInputForms(): array
    {
        return [
            'valid document' => [
                'json' => self::VALID_JSON,
                'expectedValid' => true,
            ],
            'invalid document' => [
                'json' => self::MISSING_CODE_JSON,
                'expectedValid' => false,
            ],
        ];
    }

    #[DataProvider('provideInputForms')]
    public function testInputForms(string $json, bool $expectedValid): void
    {
        $validator = new ContractValidator();
        $forms = [$json, json_decode($json, true), json_decode($json)];
        $expected = $expectedValid ? [] : [
            ['path' => '/errors/0', 'keyword' => 'required', 'message' => 'The required properties (code) are missing'],
        ];
        foreach ($forms as $form) {
            $this->assertSame($expected, $validator->validate($form, 'error'));
            if ($expectedValid) {
                $this->assertMatchesContract($form, 'error');
            } else {
                $this->assertContractFails($form);
            }
        }
    }

    public function testFixtureDirEnvironmentVariableNamesTheRecordingFolder(): void
    {
        $originalRecord = Environment::getEnv('SS_CONTRACT_RECORD');
        $originalDir = Environment::getEnv('SS_CONTRACT_FIXTURE_DIR');
        $parent = sys_get_temp_dir() . '/contract-env-' . uniqid();
        $dir = $parent . '/nested';
        $stray = __DIR__ . '/../../fixtures/api/error.env-dir.json';
        try {
            Environment::setEnv('SS_CONTRACT_RECORD', '1');
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', $dir);
            $this->recordContractFixture(json_decode(self::VALID_JSON, true), 'error', 'env-dir');
            $this->assertFileExists($dir . '/error.env-dir.json');
            $this->assertSame(
                json_decode(self::VALID_JSON, true),
                json_decode(file_get_contents($dir . '/error.env-dir.json'), true)
            );
            $this->assertFileDoesNotExist($stray);
        } finally {
            Environment::setEnv('SS_CONTRACT_RECORD', $originalRecord === false ? '' : $originalRecord);
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', $originalDir === false ? '' : $originalDir);
            foreach ([$dir . '/error.env-dir.json', $stray] as $file) {
                if (file_exists($file)) {
                    unlink($file);
                }
            }
            foreach ([$dir, $parent] as $folder) {
                if (is_dir($folder)) {
                    rmdir($folder);
                }
            }
        }
    }

    public function testEmptyFixtureDirEnvironmentVariableKeepsTheDefaultFolder(): void
    {
        $originalDir = Environment::getEnv('SS_CONTRACT_FIXTURE_DIR');
        try {
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', '');
            $default = realpath(__DIR__ . '/../../fixtures/api');
            $this->assertNotFalse($default);
            $this->assertSame($default, realpath($this->getContractFixtureDir()));
        } finally {
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', $originalDir === false ? '' : $originalDir);
        }
    }

    private function assertContractFails(mixed $form): void
    {
        try {
            $this->assertMatchesContract($form, 'error');
        } catch (AssertionFailedError) {
            $this->addToAssertionCount(1);
            return;
        }
        $this->fail('Expected an AssertionFailedError');
    }
}
