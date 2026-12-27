<?php

namespace SilverStripe\Admin\Tests\Dev;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Dev\ApiExplainTask;
use SilverStripe\Admin\ImportMapBuilder;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverFixtures;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverOwnedRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverOwner;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSecuredRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSingleton;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSubRecord;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\PolyExecution\PolyOutput;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Input\InputDefinition;
use Symfony\Component\Console\Output\BufferedOutput;

class ApiExplainTaskTest extends SapphireTest
{
    use ResolverFixtures;

    protected static $extra_dataobjects = ApiExplainTaskTest::DATAOBJECTS;

    protected $usesDatabase = true;

    private const LABELS = ['class', 'resource', 'singleton', 'permission source', 'section code', 'stage', 'writable', 'component'];

    private const TEXT_FIELD_FILE = 'silverstripe/admin:client/dist/esm/fields/TextField.js';

    private const CHECKBOX_FIELD_FILE = 'silverstripe/admin:client/dist/esm/fields/CheckboxField.js';

    protected function setUp(): void
    {
        parent::setUp();
        $this->serveResolverClasses();
        $this->createMember('plain@example.com');
        $this->createMember('viewer@example.com', 'CMS_ACCESS_CMSMain');
    }

    /**
     * @return array{int, string[]}
     */
    private function runTask(string $url, string $user): array
    {
        $task = new ApiExplainTask();
        $buffer = new BufferedOutput();
        $output = new PolyOutput(PolyOutput::FORMAT_ANSI, wrappedOutput: $buffer);
        $input = new ArrayInput(['--url' => $url, '--user' => $user], new InputDefinition($task->getOptions()));
        $input->setInteractive(false);
        $status = $task->run($input, $output);
        return [$status, preg_split('/\R/', $buffer->fetch())];
    }

    /**
     * @param string[] $lines
     * @return string[]
     */
    private function labelLines(array $lines): array
    {
        $prefixes = array_map(fn (string $label) => $label . ': ', self::LABELS);
        return array_values(array_filter($lines, function (string $line) use ($prefixes) {
            foreach ($prefixes as $prefix) {
                if (str_starts_with($line, $prefix)) {
                    return true;
                }
            }
            return false;
        }));
    }

    private function createRecord(string $class, bool $visible): DataObject
    {
        $record = $class::create(['Title' => 'Record', 'Visible' => $visible]);
        $record->write();
        return $record;
    }

    public function testRecordPrintsSevenLines(): void
    {
        $record = $this->createRecord(ResolverSubRecord::class, true);
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/records/' . $record->ID, 'plain@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverSubRecord::class,
            'resource: resolver-test/records',
            'singleton: no',
            'permission source: self',
            'section code: none',
            'stage: Stage',
            'writable: none',
        ], $this->labelLines($lines));
    }

    public function testWritablePrintsTheKeysOfTheUsersSeam(): void
    {
        $this->createMember('admin@example.com', 'ADMIN');
        $record = $this->createRecord(ResolverRecord::class, true);
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/records/' . $record->ID, 'admin@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverRecord::class,
            'resource: resolver-test/records',
            'singleton: no',
            'permission source: self',
            'section code: none',
            'stage: Stage',
            'writable: Title, Visible',
            'component: Title ' . ImportMapBuilder::create()->urlFor(self::TEXT_FIELD_FILE),
            'component: Visible ' . ImportMapBuilder::create()->urlFor(self::CHECKBOX_FIELD_FILE),
        ], $this->labelLines($lines));
    }

    public function testWritablePrintsTheResolvedUrlOfAFieldWithAnEntry(): void
    {
        $file = 'silverstripe/admin:tests/php/ImportMapBuilderTest/module.js';
        Config::modify()->set(ComponentRegistry::class, TextField::class, ['component' => $file]);
        $this->createMember('admin@example.com', 'ADMIN');
        $record = $this->createRecord(ResolverRecord::class, true);
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/records/' . $record->ID, 'admin@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverRecord::class,
            'resource: resolver-test/records',
            'singleton: no',
            'permission source: self',
            'section code: none',
            'stage: Stage',
            'writable: Title, Visible',
            'component: Title ' . ImportMapBuilder::create()->urlFor($file),
            'component: Visible ' . ImportMapBuilder::create()->urlFor(self::CHECKBOX_FIELD_FILE),
        ], $this->labelLines($lines));
    }

    public function testWritablePrintsTheWithinFileTheSchemaServes(): void
    {
        $file = 'silverstripe/admin:tests/php/ImportMapBuilderTest/module.js';
        Config::modify()->set(ComponentRegistry::class, TextField::class, [
            'component' => self::TEXT_FIELD_FILE,
            'exact' => true,
            'within' => [ResolverRecord::class => $file],
        ]);
        $this->createMember('admin@example.com', 'ADMIN');
        $record = $this->createRecord(ResolverRecord::class, true);
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/records/' . $record->ID, 'admin@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverRecord::class,
            'resource: resolver-test/records',
            'singleton: no',
            'permission source: self',
            'section code: none',
            'stage: Stage',
            'writable: Title, Visible',
            'component: Title ' . ImportMapBuilder::create()->urlFor($file),
            'component: Visible ' . ImportMapBuilder::create()->urlFor(self::CHECKBOX_FIELD_FILE),
        ], $this->labelLines($lines));
    }

    public function testOwnerSourceSectionCodeAndLiveStage(): void
    {
        $owner = ResolverOwner::create(['IsOpen' => true]);
        $owner->write();
        $owned = ResolverOwnedRecord::create(['Title' => 'Owned', 'OwnerID' => $owner->ID]);
        $owned->write();
        $secured = $this->createRecord(ResolverSecuredRecord::class, true);
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/owned-records/' . $owned->ID . '?stage=live', 'viewer@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverOwnedRecord::class,
            'resource: resolver-test/owned-records',
            'singleton: no',
            'permission source: owner Owner',
            'section code: none',
            'stage: Live',
            'writable: none',
        ], $this->labelLines($lines));
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/secured-records/' . $secured->ID, 'viewer@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverSecuredRecord::class,
            'resource: resolver-test/secured-records',
            'singleton: no',
            'permission source: self',
            'section code: CMS_ACCESS_CMSMain',
            'stage: Stage',
            'writable: none',
        ], $this->labelLines($lines));
    }

    public function testSingleton(): void
    {
        ResolverSingleton::current();
        [$status, $lines] = $this->runTask('/admin/api/resolver-test/singleton', 'viewer@example.com');
        $this->assertSame(0, $status);
        $this->assertSame([
            'class: ' . ResolverSingleton::class,
            'resource: resolver-test/singleton',
            'singleton: yes',
            'permission source: self',
            'section code: none',
            'stage: Stage',
            'writable: none',
        ], $this->labelLines($lines));
    }

    public static function provideUnresolvableUrlPrintsErrorCode(): array
    {
        return [
            'unknown address' => [
                'url' => '/admin/api/nope/nope',
                'user' => 'plain@example.com',
                'code' => 'not_found',
            ],
            'hidden record' => [
                'url' => '/admin/api/resolver-test/records/{hidden}',
                'user' => 'plain@example.com',
                'code' => 'not_found',
            ],
            'invalid stage' => [
                'url' => '/admin/api/resolver-test/records/{visible}?stage=draft',
                'user' => 'plain@example.com',
                'code' => 'invalid_stage',
            ],
            'singleton the user cannot view' => [
                'url' => '/admin/api/resolver-test/singleton',
                'user' => 'plain@example.com',
                'code' => 'forbidden',
            ],
            'singleton with an ID' => [
                'url' => '/admin/api/resolver-test/singleton/1',
                'user' => 'viewer@example.com',
                'code' => 'not_found',
            ],
            'no such member' => [
                'url' => '/admin/api/resolver-test/records/{visible}',
                'user' => 'nobody@example.com',
                'code' => 'unauthenticated',
            ],
        ];
    }

    #[DataProvider('provideUnresolvableUrlPrintsErrorCode')]
    public function testUnresolvableUrlPrintsErrorCode(string $url, string $user, string $code): void
    {
        $hidden = $this->createRecord(ResolverRecord::class, false);
        $visible = $this->createRecord(ResolverRecord::class, true);
        ResolverSingleton::current();
        $url = str_replace(['{hidden}', '{visible}'], [(string) $hidden->ID, (string) $visible->ID], $url);
        [$status, $lines] = $this->runTask($url, $user);
        $this->assertSame(1, $status);
        $this->assertContains('error: ' . $code, $lines);
        $this->assertSame([], $this->labelLines($lines));
    }

    public function testDevOnlyAndNeverOverHttp(): void
    {
        $record = $this->createRecord(ResolverRecord::class, true);
        $url = '/admin/api/resolver-test/records/' . $record->ID;
        $this->assertFalse(ApiExplainTask::canRunInBrowser());
        $this->assertSame('tasks:api-explain', ApiExplainTask::getName());
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            $this->assertFalse(ApiExplainTask::canRunInCli());
            [$status, $lines] = $this->runTask($url, 'plain@example.com');
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertSame(1, $status);
        $this->assertSame([], $this->labelLines($lines));
    }
}
