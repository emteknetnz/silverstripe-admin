<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ConfirmTest\ConfirmOther;
use SilverStripe\Admin\Tests\Api\ConfirmTest\ConfirmRecord;
use SilverStripe\Admin\Tests\Api\ConfirmTest\RetitleHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Core\Config\Config;

class OperationLabelsTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ConfirmRecord::class,
        ConfirmOther::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => ConfirmRecord::class, 'module' => 'confirm-test', 'name' => 'records'],
            ['class' => ConfirmOther::class, 'module' => 'confirm-test', 'name' => 'others'],
        ]);
        foreach ([ConfirmRecord::class, ConfirmOther::class] as $class) {
            $class::create(['Title' => 'Row'])->write();
        }
    }

    private function createOperation(string $name, string $class, array $extra = []): array
    {
        $operation = ['name' => $name, 'classes' => [$class], 'can' => 'canEdit', 'handler' => RetitleHandler::class];
        return $operation + $extra;
    }

    public static function provideApiRootSendsTheLabelsThatOperationsDeclare(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'viewer' => ['role' => 'viewer'],
        ];
    }

    #[DataProvider('provideApiRootSendsTheLabelsThatOperationsDeclare')]
    public function testApiRootSendsTheLabelsThatOperationsDeclare(string $role): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', [
            $this->createOperation('poke', ConfirmRecord::class, ['label' => 'i18n_singular_name']),
            $this->createOperation('plain', ConfirmRecord::class),
            $this->createOperation('other', ConfirmOther::class),
        ]);
        $this->actAs($role);
        $response = $this->apiGet('admin/api', 'api-root');
        $this->assertStatus(200, $response);
        $resources = json_decode((string) $response->getBody(), true)['modules']['confirm-test']['resources'];
        $this->assertSame(
            ['poke' => ConfirmRecord::singleton()->i18n_singular_name()],
            $resources['records']['operationLabels'] ?? null
        );
        $this->assertArrayNotHasKey('operationLabels', $resources['others']);
    }

    public static function provideLabelThatNamesNoMethodStopsTheRegistry(): array
    {
        return [
            'method that does not exist' => [
                'label' => 'noSuchMethod',
                'pattern' => '/^(?=.*poke)(?=.*noSuchMethod\(\))/s',
            ],
            'empty string' => [
                'label' => '',
                'pattern' => '/poke/',
            ],
            'array' => [
                'label' => ['i18n_singular_name'],
                'pattern' => '/poke/',
            ],
        ];
    }

    #[DataProvider('provideLabelThatNamesNoMethodStopsTheRegistry')]
    public function testLabelThatNamesNoMethodStopsTheRegistry(string|array $label, string $pattern): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', [
            $this->createOperation('poke', ConfirmRecord::class, ['label' => $label]),
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches($pattern);
        OperationRegistry::singleton()->getOperations();
    }
}
