<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestCategory;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestChild;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestGrandchild;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestParent;
use SilverStripe\Admin\Tests\Api\VariantFactoriesTest\ChildFormFactory;
use SilverStripe\Admin\Tests\Api\VariantFactoriesTest\ParentFormFactory;
use SilverStripe\Control\Controller;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Member;

class VariantFactoriesTest extends SapphireTest
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        RegistryTestParent::class,
        RegistryTestChild::class,
        RegistryTestGrandchild::class,
    ];

    private function setVariant(array $variant): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => RegistryTestParent::class, 'variants' => ['editor' => $variant]],
        ]);
    }

    private function buildForm(string $class): Form
    {
        $entry = ResourceRegistry::singleton()->findForClass($class);
        $context = ApiContext::create(Member::create(), $entry, $class::create(), false, 'editor');
        return ServedFormFactory::singleton()->createForm($context, Controller::create());
    }

    private function fieldNames(Form $form): array
    {
        return array_keys($form->Fields()->dataFields());
    }

    /**
     * @param string[] $parts
     */
    private function assertLogicExceptionContaining(callable $action, array $parts): void
    {
        try {
            $action();
        } catch (LogicException $e) {
            foreach ($parts as $part) {
                $this->assertStringContainsString($part, $e->getMessage());
            }
            return;
        }
        $this->fail('Expected a LogicException');
    }

    public static function provideNearestFactoryToTheClassWins(): array
    {
        $parentFirst = [
            RegistryTestParent::class => ParentFormFactory::class,
            RegistryTestChild::class => ChildFormFactory::class,
        ];
        $childFirst = array_reverse($parentFirst, true);
        return [
            'parent, parent listed first' => [
                'class' => RegistryTestParent::class,
                'factories' => $parentFirst,
                'expected' => ['ParentMarker'],
            ],
            'parent, child listed first' => [
                'class' => RegistryTestParent::class,
                'factories' => $childFirst,
                'expected' => ['ParentMarker'],
            ],
            'child, parent listed first' => [
                'class' => RegistryTestChild::class,
                'factories' => $parentFirst,
                'expected' => ['ChildMarker'],
            ],
            'child, child listed first' => [
                'class' => RegistryTestChild::class,
                'factories' => $childFirst,
                'expected' => ['ChildMarker'],
            ],
            'grandchild, parent listed first' => [
                'class' => RegistryTestGrandchild::class,
                'factories' => $parentFirst,
                'expected' => ['ChildMarker'],
            ],
            'grandchild, child listed first' => [
                'class' => RegistryTestGrandchild::class,
                'factories' => $childFirst,
                'expected' => ['ChildMarker'],
            ],
        ];
    }

    #[DataProvider('provideNearestFactoryToTheClassWins')]
    public function testNearestFactoryToTheClassWins(string $class, array $factories, array $expected): void
    {
        $this->setVariant(['factories' => $factories]);
        $this->assertSame($expected, $this->fieldNames($this->buildForm($class)));
    }

    public static function provideWrongVariantStopsTheRegistry(): array
    {
        $factory = ParentFormFactory::class;
        $factories = [RegistryTestParent::class => ParentFormFactory::class];
        return [
            'no key' => ['variant' => []],
            'only read_only' => ['variant' => ['read_only' => ['Title']]],
            'method and factory' => ['variant' => ['method' => 'getCMSFields', 'factory' => $factory]],
            'method and factories' => ['variant' => ['method' => 'getCMSFields', 'factories' => $factories]],
            'factory and factories' => ['variant' => ['factory' => $factory, 'factories' => $factories]],
            'all three keys' => [
                'variant' => ['method' => 'getCMSFields', 'factory' => $factory, 'factories' => $factories],
            ],
            'factory that is no factory' => ['variant' => ['factory' => RegistryTestCategory::class]],
            'factories with a class that is no factory' => [
                'variant' => ['factories' => [RegistryTestParent::class => RegistryTestCategory::class]],
            ],
            'factories with a class that does not exist' => [
                'variant' => ['factories' => [RegistryTestParent::class => 'App\NoSuchFactory']],
            ],
            'empty factories' => ['variant' => ['factories' => []]],
            'factories key outside the entry' => [
                'variant' => ['factories' => $factories + [RegistryTestCategory::class => $factory]],
            ],
        ];
    }

    #[DataProvider('provideWrongVariantStopsTheRegistry')]
    public function testWrongVariantStopsTheRegistry(array $variant): void
    {
        $this->setVariant($variant);
        $this->assertLogicExceptionContaining(
            fn() => ResourceRegistry::singleton()->getServedClasses(),
            [RegistryTestParent::class, 'editor']
        );
    }

    public function testClassWithNoFactoryHasNoForm(): void
    {
        $this->setVariant(['factories' => [RegistryTestChild::class => ChildFormFactory::class]]);
        ResourceRegistry::singleton()->getServedClasses();
        $this->assertLogicExceptionContaining(
            fn() => $this->buildForm(RegistryTestParent::class),
            [RegistryTestParent::class, 'editor']
        );
        $this->assertSame(['ChildMarker'], $this->fieldNames($this->buildForm(RegistryTestChild::class)));
    }

    public static function provideVariantWithOneMethodOrFactoryBuildsItsForm(): array
    {
        return [
            'method' => [
                'variant' => ['method' => 'getCMSFields'],
                'field' => 'Code',
            ],
            'factory' => [
                'variant' => ['factory' => ParentFormFactory::class],
                'field' => 'ParentMarker',
            ],
        ];
    }

    #[DataProvider('provideVariantWithOneMethodOrFactoryBuildsItsForm')]
    public function testVariantWithOneMethodOrFactoryBuildsItsForm(array $variant, string $field): void
    {
        $this->setVariant($variant);
        $form = $this->buildForm(RegistryTestGrandchild::class);
        $this->assertNotNull($form->Fields()->dataFieldByName($field));
    }
}
