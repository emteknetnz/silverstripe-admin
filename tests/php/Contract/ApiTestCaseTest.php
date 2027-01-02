<?php

namespace SilverStripe\Admin\Tests\Contract;

use InvalidArgumentException;
use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\Director;
use SilverStripe\Core\Environment;
use SilverStripe\Forms\TextField;
use stdClass;

class ApiTestCaseTest extends ApiTestCase
{
    protected $usesDatabase = true;

    private const SS_BOOT_BYTES = <<<'JSON'
{
  "apiUrl": "/admin/api",
  "routerBase": "/admin",
  "registry": {}
}

JSON;

    private string $fixtureDir = '';

    private mixed $originalRecordSetting = null;

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', ['contract-test' => ContractTestController::class]);
        $this->fixtureDir = sys_get_temp_dir() . '/contract-fixtures-' . uniqid();
        mkdir($this->fixtureDir);
        $this->originalRecordSetting = Environment::getEnv('SS_CONTRACT_RECORD');
    }

    protected function tearDown(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', $this->originalRecordSetting === false ? '' : $this->originalRecordSetting);
        foreach (glob($this->fixtureDir . '/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($this->fixtureDir);
        parent::tearDown();
    }

    protected function getContractFixtureDir(): string
    {
        return $this->fixtureDir;
    }

    public function testValidSampleResponsePasses(): void
    {
        $response = $this->apiGet('contract-test?schema=error&sample=valid.spec-example', 'error');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('field_not_writable', json_decode($response->getBody(), true)['errors'][0]['code']);
    }

    public function testInvalidSampleResponseFailsWithPathAndKeyword(): void
    {
        try {
            $this->apiGet('contract-test?schema=error&sample=invalid.required.missing-code', 'error');
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('Data does not match contract schema "error":', $e->getMessage());
            $lines = array_map('trim', explode("\n", $e->getMessage()));
            $this->assertContains('/errors/0 [required] The required properties (code) are missing', $lines);
            return;
        }
        $this->fail('The invalid response did not fail.');
    }

    public function testNonJsonBodyFails(): void
    {
        $this->expectException(AssertionFailedError::class);
        $this->apiGet('contract-test?raw=1', 'error');
    }

    public function testNoContentResponseIsNotValidated(): void
    {
        $response = $this->apiDelete('contract-test?status=204', 'error');
        $this->assertSame(204, $response->getStatusCode());
        $this->assertSame('', $response->getBody());
    }

    public static function provideHelperSendsMethod(): array
    {
        return [
            'get' => ['helper' => 'apiGet', 'method' => 'GET'],
            'post' => ['helper' => 'apiPost', 'method' => 'POST'],
            'patch' => ['helper' => 'apiPatch', 'method' => 'PATCH'],
            'put' => ['helper' => 'apiPut', 'method' => 'PUT'],
            'delete' => ['helper' => 'apiDelete', 'method' => 'DELETE'],
        ];
    }

    #[DataProvider('provideHelperSendsMethod')]
    public function testHelperSendsMethod(string $helper, string $method): void
    {
        $response = $this->{$helper}('contract-test?echo=1', 'plain-list');
        $this->assertSame(200, $response->getStatusCode());
        $item = json_decode($response->getBody(), true)['items'][0];
        $this->assertSame($method, $item['method']);
        $this->assertSame('application/json', $item['contentType']);
        $this->assertSame('application/json', $item['accept']);
    }

    public function testApiRequestSendsBodyAsJson(): void
    {
        $body = ['Title' => 'Home', 'ids' => [3, 4]];
        $response = $this->apiRequest('POST', 'contract-test?echo=1', 'plain-list', $body);
        $this->assertSame($body, json_decode($response->getBody(), true)['items'][0]['body']);
    }

    public function testRecorderWritesNothingWithoutEnvVar(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '');
        $data = json_decode(file_get_contents($this->getSamplePath('error', 'valid.spec-example')));
        $this->recordContractFixture($data, 'error', 'quiet');
        $this->assertSame([], array_values(array_diff(scandir($this->fixtureDir), ['.', '..'])));
    }

    public function testRecorderWritesNormalisedFile(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        $this->recordContractFixture(self::getNormalisationInput(), 'batch-operation-result', 'normalised');
        $this->assertSame(['batch-operation-result.normalised.json'], $this->listFixtureFiles());
        $this->assertSame(
            self::getNormalisedBytes(),
            file_get_contents($this->fixtureDir . '/batch-operation-result.normalised.json')
        );
    }

    public function testSecondRecordingIsByteIdentical(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        $path = $this->fixtureDir . '/batch-operation-result.twice.json';
        $this->recordContractFixture(self::getNormalisationInput(), 'batch-operation-result', 'twice');
        $first = file_get_contents($path);
        $this->recordContractFixture(self::getNormalisationInput(), 'batch-operation-result', 'twice');
        $second = file_get_contents($path);
        $this->assertSame($first, $second);
        $this->assertSame(self::getNormalisedBytes(), $second);
    }

    public function testJsonStringIsRecordedWithEmptyObjectKept(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        $this->recordContractFixture(file_get_contents($this->getSamplePath('ss-boot', 'valid.empty-registry')), 'ss-boot', 'from-string');
        $this->assertSame(self::SS_BOOT_BYTES, file_get_contents($this->fixtureDir . '/ss-boot.from-string.json'));
    }

    public function testInvalidDocumentIsNotWritten(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        try {
            $this->recordContractFixture(file_get_contents($this->getSamplePath('error', 'invalid.required.missing-code')), 'error', 'bad');
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('Data does not match contract schema "error":', $e->getMessage());
            $this->assertStringContainsString('/errors/0 [required]', $e->getMessage());
            $this->assertFileDoesNotExist($this->fixtureDir . '/error.bad.json');
            $this->assertSame([], $this->listFixtureFiles());
            return;
        }
        $this->fail('The invalid document did not fail.');
    }

    public static function provideBadLabelThrows(): array
    {
        return [
            'upper case' => ['label' => 'Shell-Page'],
            'underscore' => ['label' => 'shell_page'],
            'empty' => ['label' => ''],
            'path' => ['label' => '../escape'],
            'dot' => ['label' => 'a.b'],
        ];
    }

    #[DataProvider('provideBadLabelThrows')]
    public function testBadLabelThrows(string $label): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        $data = file_get_contents($this->getSamplePath('ss-boot', 'valid.empty-registry'));
        try {
            $this->recordContractFixture($data, 'ss-boot', $label);
        } catch (InvalidArgumentException) {
            $this->assertSame([], $this->listFixtureFiles());
            return;
        }
        $this->fail('The bad label did not throw.');
    }

    public function testApiRequestWithFixtureRecordsBody(): void
    {
        Environment::setEnv('SS_CONTRACT_RECORD', '1');
        $this->apiRequest('GET', 'contract-test?schema=ss-boot&sample=valid.empty-registry', 'ss-boot', fixture: 'via-request');
        $this->assertSame(self::SS_BOOT_BYTES, file_get_contents($this->fixtureDir . '/ss-boot.via-request.json'));
    }

    public function testRecordedShellPageFixtureIsInTheRepository(): void
    {
        $path = __DIR__ . '/../../fixtures/api/ss-boot.shell-page.json';
        $this->assertFileExists($path);
        $content = file_get_contents($path);
        $this->assertMatchesContract($content, 'ss-boot');
        $boot = json_decode($content, true);
        $this->assertSame(['/admin/api', '/admin'], [$boot['apiUrl'], $boot['routerBase']]);
        $this->assertArrayHasKey(TextField::class, $boot['registry']);
    }

    private function getSamplePath(string $schema, string $sample): string
    {
        return __DIR__ . '/../../contract/samples/' . $schema . '/' . $sample . '.json';
    }

    private function listFixtureFiles(): array
    {
        return array_values(array_diff(scandir($this->fixtureDir), ['.', '..']));
    }

    private static function getNormalisationInput(): array
    {
        return [
            'errors' => [
                ['code' => 'not_found', 'id' => 99, 'type' => 'error', 'value' => 'The record does not exist.'],
            ],
            'items' => [
                [
                    'Created' => '2026-12-01T08:15:00',
                    'ID' => 57,
                    'LastEdited' => '2026-12-13 10:20:30',
                    'ParentID' => 0,
                    'PublishDate' => '2026-12-13',
                    'Thumbnail' => '/assets/Uploads/photo.jpg?h=0123456789ab',
                    'Title' => "Caf\u{e9} 57",
                    'csrfToken' => 'abcdef0123',
                    'links' => ['self' => '/admin/api/cms/pages/57/versions/5'],
                    'meta' => [
                        'can' => new stdClass(),
                        'className' => 'Page',
                        'etag' => 'W/"1a2b3c"',
                        'extensions' => [],
                        'status' => 'published',
                    ],
                ],
                [
                    'Created' => '2026-12-02 09:00:00',
                    'ID' => 9,
                    'ParentID' => 57,
                    'Title' => 'Since 2026-12-13',
                    'links' => ['self' => '/admin/api/cms/pages/9'],
                    'meta' => ['className' => 'Page', 'extensions' => []],
                ],
            ],
            'removed' => [14, 57],
        ];
    }

    private static function getNormalisedBytes(): string
    {
        return <<<JSON
{
  "errors": [
    {
      "code": "not_found",
      "id": 1,
      "type": "error",
      "value": "The record does not exist."
    }
  ],
  "items": [
    {
      "Created": "2000-01-01 00:00:00",
      "ID": 2,
      "LastEdited": "2000-01-01 00:00:00",
      "ParentID": 0,
      "PublishDate": "2000-01-01",
      "Thumbnail": "/assets/Uploads/photo.jpg?h=000000000000",
      "Title": "Caf\u{e9} 57",
      "csrfToken": "<csrfToken>",
      "links": {
        "self": "/admin/api/cms/pages/2/versions/5"
      },
      "meta": {
        "can": {},
        "className": "Page",
        "etag": "<etag>",
        "extensions": [],
        "status": "published"
      }
    },
    {
      "Created": "2000-01-01 00:00:00",
      "ID": 3,
      "ParentID": 2,
      "Title": "Since 2026-12-13",
      "links": {
        "self": "/admin/api/cms/pages/3"
      },
      "meta": {
        "className": "Page",
        "extensions": []
      }
    }
  ],
  "removed": [
    4,
    2
  ]
}

JSON;
    }
}
