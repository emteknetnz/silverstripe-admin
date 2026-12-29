<?php

namespace SilverStripe\Admin\Tests;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Fields\ApiMultiPicker;
use SilverStripe\Admin\Api\Fields\ApiSinglePicker;
use SilverStripe\Admin\Api\Fields\ApiTreePicker;
use SilverStripe\Admin\Api\Fields\MemberGroupsField;
use SilverStripe\Admin\Api\Fields\PasswordEntryField;
use SilverStripe\Admin\Api\Fields\PermissionCodesField;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\ImportMapBuilder;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryChild;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryCompositeField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryComponentField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryDropdownField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryGrandChild;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryHtmlReadonlyField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryParent;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryRow;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistrySubField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryTab;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryTabSet;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryTextareaField;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Forms\CheckboxField;
use SilverStripe\Forms\CheckboxSetField;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldGroup;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\ConfirmedPasswordField;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\CurrencyField;
use SilverStripe\Forms\CurrencyField_Disabled;
use SilverStripe\Forms\CurrencyField_Readonly;
use SilverStripe\Forms\DateField;
use SilverStripe\Forms\DateField_Disabled;
use SilverStripe\Forms\DatetimeField;
use SilverStripe\Forms\TimeField;
use SilverStripe\Forms\TimeField_Readonly;
use SilverStripe\Forms\EmailField;
use SilverStripe\Forms\GroupedDropdownField;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField_Readonly;
use SilverStripe\Forms\HTMLReadonlyField;
use SilverStripe\Forms\HeaderField;
use SilverStripe\Forms\HiddenField;
use SilverStripe\Forms\LabelField;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\LookupField;
use SilverStripe\Forms\LiteralField;
use SilverStripe\Forms\MoneyField;
use SilverStripe\Forms\NumericField;
use SilverStripe\Forms\OptionsetField;
use SilverStripe\Forms\SearchableDropdownField;
use SilverStripe\Forms\SearchableLookupField;
use SilverStripe\Forms\SearchableMultiDropdownField;
use SilverStripe\Forms\PasswordField;
use SilverStripe\Forms\TextareaField;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\UrlField;
use SilverStripe\ORM\Connect\TempDatabase;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionCheckboxSetField;

class ComponentRegistryTest extends SapphireTest
{
    protected $usesDatabase = true;

    private const RESOURCE = 'silverstripe/admin:tests/php/ComponentRegistryTest/';

    private const FIXTURE_DIRECTORY = __DIR__ . '/ComponentRegistryTest/';

    private string $temporaryName = '';

    protected function tearDown(): void
    {
        if ($this->temporaryName !== '') {
            $directory = self::FIXTURE_DIRECTORY . $this->temporaryName;
            array_map('unlink', glob($directory . '/*') ?: []);
            if (is_dir($directory)) {
                rmdir($directory);
            }
        }
        parent::tearDown();
    }

    private function unhashed(string $name): string
    {
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/ComponentRegistryTest/' . $name;
    }

    private function removeShippedEntries(): void
    {
        Config::modify()->remove(ComponentRegistry::class, DataObject::class);
        Config::modify()->remove(ComponentRegistry::class, UnsupportedField::class);
        $coreFields = [
            TextField::class,
            TextareaField::class,
            CheckboxField::class,
            DropdownField::class,
            NumericField::class,
        ];
        foreach ($coreFields as $class) {
            Config::modify()->remove(ComponentRegistry::class, $class);
        }
    }

    private function setEntry(string $class, array $entry): void
    {
        Config::modify()->set(ComponentRegistry::class, $class, $entry);
    }

    /**
     * @param string[] $names
     */
    private function createTemporaryFiles(array $names): void
    {
        $this->temporaryName = 'tmp-' . uniqid();
        mkdir(self::FIXTURE_DIRECTORY . $this->temporaryName);
        foreach ($names as $name) {
            file_put_contents(self::FIXTURE_DIRECTORY . $this->temporaryName . '/' . $name, 'export default 1;');
        }
    }

    private function temporaryResource(string $name): string
    {
        return self::RESOURCE . $this->temporaryName . '/' . $name;
    }

    private function sortedSlots(ComponentRegistry $registry, string $class): array
    {
        $slots = $registry->resolveSlots($class);
        ksort($slots);
        return $slots;
    }

    public function testResolveFieldUsesTheNearestEntryInTheClassChain(): void
    {
        $this->setEntry(TextField::class, ['component' => self::RESOURCE . 'text.js']);
        $this->setEntry(RegistryField::class, ['component' => self::RESOURCE . 'field.js']);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('field.js'), $registry->resolveField(RegistrySubField::create('Sub')));
        $this->assertSame($this->unhashed('field.js'), $registry->resolveField(RegistryField::create('Own')));
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField(TextField::create('Text')));
    }

    public function testResolveFieldExactEntryAppliesToItsOwnClassOnly(): void
    {
        $this->setEntry(RegistryField::class, ['component' => self::RESOURCE . 'field.js', 'exact' => true]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('field.js'), $registry->resolveField(RegistryField::create('Own')));
        $this->assertNull($registry->resolveField(RegistrySubField::create('Sub')));
        $this->setEntry(TextField::class, ['component' => self::RESOURCE . 'text.js']);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField(RegistrySubField::create('Sub')));
    }

    public function testResolveFieldInheritedEntrySkipsAFieldWithASchemaComponent(): void
    {
        $this->setEntry(RegistryField::class, ['component' => self::RESOURCE . 'field.js']);
        $registry = ComponentRegistry::create(false);
        $this->assertNull($registry->resolveField(RegistryComponentField::create('C')));
        $this->setEntry(RegistryComponentField::class, ['component' => self::RESOURCE . 'own.js']);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('own.js'), $registry->resolveField(RegistryComponentField::create('C')));
    }

    public function testResolveFieldSkipsAnEntryWithNoComponent(): void
    {
        $this->setEntry(RegistryField::class, ['component' => self::RESOURCE . 'field.js']);
        $this->setEntry(RegistrySubField::class, ['extensions' => ['x' => self::RESOURCE . 'ext.js']]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('field.js'), $registry->resolveField(RegistrySubField::create('Sub')));
        $this->assertNull($registry->resolveField(HiddenField::create('Box')));
    }

    public function testResolveClassUsesTheNearestParentEntry(): void
    {
        $this->setEntry(RegistryParent::class, ['component' => self::RESOURCE . 'parent.js']);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('parent.js'), $registry->resolveClass(RegistryChild::class));
        $this->assertSame($this->unhashed('parent.js'), $registry->resolveClass(RegistryParent::class));
        $this->assertNull($registry->resolveClass(Member::class));
        $this->setEntry(RegistryParent::class, ['component' => self::RESOURCE . 'parent.js', 'exact' => true]);
        $registry = ComponentRegistry::create(false);
        $this->assertNull($registry->resolveClass(RegistryChild::class));
        $this->assertSame($this->unhashed('parent.js'), $registry->resolveClass(RegistryParent::class));
    }

    public function testResolveExtensionsMergesParentFirstAndNullRemoves(): void
    {
        $this->setEntry(RegistryParent::class, ['extensions' => [
            'a' => self::RESOURCE . 'a.js',
            'b' => self::RESOURCE . 'b.js',
            'c' => self::RESOURCE . 'c.js',
        ]]);
        $this->setEntry(RegistryChild::class, ['extensions' => [
            'b' => null,
            'a' => self::RESOURCE . 'a2.js',
            'd' => self::RESOURCE . 'd.js',
        ]]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame([
            $this->unhashed('a2.js'),
            $this->unhashed('c.js'),
            $this->unhashed('d.js'),
        ], $registry->resolveExtensions(RegistryChild::class));
        $this->assertSame([
            $this->unhashed('a.js'),
            $this->unhashed('b.js'),
            $this->unhashed('c.js'),
        ], $registry->resolveExtensions(RegistryParent::class));
        $this->assertSame([], $registry->resolveExtensions(Member::class));
    }

    public function testResolveExtensionsNullInTheChainStaysRemoved(): void
    {
        $this->setEntry(RegistryParent::class, ['extensions' => [
            'a' => self::RESOURCE . 'a.js',
            'b' => self::RESOURCE . 'b.js',
        ]]);
        $this->setEntry(RegistryChild::class, ['extensions' => ['b' => null]]);
        $this->setEntry(RegistryGrandChild::class, ['extensions' => ['b' => self::RESOURCE . 'b3.js']]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame([$this->unhashed('a.js')], $registry->resolveExtensions(RegistryGrandChild::class));
    }

    public function testResolveSlotsKeysEveryDeclaredSlot(): void
    {
        $this->removeShippedEntries();
        Config::modify()->merge(ComponentRegistry::class, 'declared_slots', [RegistryChild::class => ['sidebar']]);
        $this->setEntry(RegistryParent::class, ['slots' => [
            'form-top' => ['s1' => self::RESOURCE . 's1.js', 's2' => self::RESOURCE . 's2.js'],
            'actions' => ['s1' => self::RESOURCE . 'act.js'],
        ]]);
        $this->setEntry(RegistryChild::class, ['slots' => [
            'form-top' => ['s1' => null, 's2' => self::RESOURCE . 's2b.js', 's3' => self::RESOURCE . 's3.js'],
            'sidebar' => ['side' => self::RESOURCE . 'side.js'],
        ]]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame([
            'actions' => [$this->unhashed('act.js')],
            'form-bottom' => [],
            'form-top' => [$this->unhashed('s2b.js'), $this->unhashed('s3.js')],
            'sidebar' => [$this->unhashed('side.js')],
        ], $this->sortedSlots($registry, RegistryChild::class));
        $this->assertSame([
            'actions' => [$this->unhashed('act.js')],
            'form-bottom' => [],
            'form-top' => [$this->unhashed('s1.js'), $this->unhashed('s2.js')],
        ], $this->sortedSlots($registry, RegistryParent::class));
        $this->assertSame([
            'actions' => [],
            'form-bottom' => [],
            'form-top' => [],
        ], $this->sortedSlots($registry, Member::class));
    }

    public static function provideUrlsCarryTheContentHash(): array
    {
        return [
            'files checked' => ['checkFiles' => true],
            'files unchecked' => ['checkFiles' => false],
        ];
    }

    #[DataProvider('provideUrlsCarryTheContentHash')]
    public function testUrlsCarryTheContentHash(bool $checkFiles): void
    {
        $this->removeShippedEntries();
        $this->createTemporaryFiles(['comp.js', 'ext.js', 'slot.js']);
        $component = $this->temporaryResource('comp.js');
        $extension = $this->temporaryResource('ext.js');
        $slot = $this->temporaryResource('slot.js');
        $this->setEntry(RegistryParent::class, [
            'component' => $component,
            'extensions' => ['e' => $extension],
            'slots' => ['form-top' => ['s' => $slot]],
        ]);
        $registry = ComponentRegistry::create($checkFiles);
        $builder = ImportMapBuilder::create();
        $class = $registry->resolveClass(RegistryParent::class);
        $extensions = $registry->resolveExtensions(RegistryParent::class);
        $slots = $registry->resolveSlots(RegistryParent::class)['form-top'];
        $this->assertSame($builder->urlFor($component), $class);
        $this->assertSame([$builder->urlFor($extension)], $extensions);
        $this->assertSame([$builder->urlFor($slot)], $slots);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $class);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $extensions[0]);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $slots[0]);
    }

    public function testNonClassKeyThrowsOnFirstUse(): void
    {
        $this->setEntry('App\NoSuch\MissingClass', ['component' => self::RESOURCE . 'x.js']);
        $registry = ComponentRegistry::create(false);
        try {
            $registry->resolveClass(RegistryParent::class);
            $this->fail('Expected a LogicException');
        } catch (LogicException $exception) {
            $this->assertStringContainsString('App\NoSuch\MissingClass', $exception->getMessage());
            $this->assertStringNotContainsString('declared_slots', $exception->getMessage());
        }
    }

    public static function provideMissingFileThrows(): array
    {
        $resource = 'silverstripe/admin:tests/php/ComponentRegistryTest/';
        return [
            'component' => [
                'entry' => ['component' => $resource . 'missing-component.js'],
                'file' => $resource . 'missing-component.js',
            ],
            'extension' => [
                'entry' => ['extensions' => ['e' => $resource . 'missing-extension.js']],
                'file' => $resource . 'missing-extension.js',
            ],
            'slot' => [
                'entry' => ['slots' => ['form-top' => ['s' => $resource . 'missing-slot.js']]],
                'file' => $resource . 'missing-slot.js',
            ],
            'within' => [
                'entry' => ['within' => [RegistryChild::class => $resource . 'missing-within.js']],
                'file' => $resource . 'missing-within.js',
            ],
        ];
    }

    #[DataProvider('provideMissingFileThrows')]
    public function testMissingFileThrows(array $entry, string $file): void
    {
        $this->removeShippedEntries();
        $this->setEntry(RegistryParent::class, $entry);
        $registry = ComponentRegistry::create(true);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage($file);
        $registry->resolveClass(RegistryChild::class);
    }

    public function testNullKeysNameNoFileAndAreNotChecked(): void
    {
        $this->removeShippedEntries();
        $this->createTemporaryFiles(['comp.js']);
        $component = $this->temporaryResource('comp.js');
        $this->setEntry(RegistryParent::class, [
            'component' => $component,
            'extensions' => ['e' => null],
            'slots' => ['form-top' => ['s' => null]],
        ]);
        $registry = ComponentRegistry::create(true);
        $this->assertSame([], $registry->resolveExtensions(RegistryParent::class));
        $this->assertSame([], $registry->resolveSlots(RegistryParent::class)['form-top']);
        $this->assertSame(ImportMapBuilder::create()->urlFor($component), $registry->resolveClass(RegistryParent::class));
    }

    public static function provideUndeclaredSlotThrows(): array
    {
        return [
            'undeclared anywhere' => [
                'declared' => [],
                'slot' => 'no-such-slot',
            ],
            'declared only on a subclass' => [
                'declared' => [RegistryChild::class => ['sidebar']],
                'slot' => 'sidebar',
            ],
        ];
    }

    #[DataProvider('provideUndeclaredSlotThrows')]
    public function testUndeclaredSlotThrows(array $declared, string $slot): void
    {
        if ($declared) {
            Config::modify()->merge(ComponentRegistry::class, 'declared_slots', $declared);
        }
        $this->setEntry(RegistryParent::class, ['slots' => [$slot => ['s' => self::RESOURCE . 's.js']]]);
        $registry = ComponentRegistry::create(false);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage($slot);
        $registry->resolveSlots(RegistryParent::class);
    }

    public function testUncheckedMissingFileThrowsNothingAndHasNoHash(): void
    {
        $this->setEntry(RegistryParent::class, [
            'component' => 'vendor/silverstripe/admin/tests/php/ComponentRegistryTest/project-missing.js',
            'extensions' => ['e' => self::RESOURCE . 'missing-ext.js'],
            'slots' => ['form-top' => ['s' => self::RESOURCE . 'missing-slot.js']],
        ]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('project-missing.js'), $registry->resolveClass(RegistryParent::class));
        $this->assertSame([$this->unhashed('missing-ext.js')], $registry->resolveExtensions(RegistryParent::class));
        $slots = $registry->resolveSlots(RegistryParent::class)['form-top'];
        $this->assertSame($this->unhashed('missing-slot.js'), end($slots));
    }

    public function testCreateUnderTheTemporaryDatabaseChecksNoFile(): void
    {
        $this->assertTrue(TempDatabase::create()->isUsed());
        $this->setEntry(RegistryParent::class, [
            'component' => self::RESOURCE . 'missing-component.js',
            'extensions' => ['e' => self::RESOURCE . 'missing-ext.js'],
        ]);
        $registry = ComponentRegistry::create();
        $this->assertSame($this->unhashed('missing-component.js'), $registry->resolveClass(RegistryParent::class));
        $this->assertSame([$this->unhashed('missing-ext.js')], $registry->resolveExtensions(RegistryParent::class));
    }

    public function testShippedRegistryConfig(): void
    {
        $this->assertSame(
            ['form-top', 'form-bottom', 'actions'],
            Config::inst()->get(ComponentRegistry::class, 'declared_slots')[DataObject::class]
        );
        $registry = ComponentRegistry::create();
        $slots = $this->sortedSlots($registry, Member::class);
        $this->assertSame(['actions', 'form-bottom', 'form-top'], array_keys($slots));
        $this->assertSame([], $slots['actions']);
        $this->assertSame([], $slots['form-bottom']);
        $this->assertCount(1, $slots['form-top']);
        $pattern = '#^%s(\?h=[0-9a-f]{12})?$#';
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/';
        $this->assertMatchesRegularExpression(sprintf($pattern, preg_quote($base . 'slots/RecordStatus.js', '#')), $slots['form-top'][0]);
        $this->assertMatchesRegularExpression(
            sprintf($pattern, preg_quote($base . 'fields/UnsupportedField.js', '#')),
            $registry->resolveField(UnsupportedField::create('Odd'))
        );
        $this->assertSame([], $registry->resolveExtensions(Member::class));
    }

    public static function provideShippedCoreFieldEntries(): array
    {
        return [
            'TextField' => ['class' => TextField::class, 'shortName' => 'TextField', 'subclass' => PasswordField::class],
            'TextareaField' => [
                'class' => TextareaField::class,
                'shortName' => 'TextareaField',
                'subclass' => RegistryTextareaField::class,
            ],
            'CheckboxField' => ['class' => CheckboxField::class, 'shortName' => 'CheckboxField', 'subclass' => null],
            'DropdownField' => [
                'class' => DropdownField::class,
                'shortName' => 'DropdownField',
                'subclass' => RegistryDropdownField::class,
            ],
            'OptionsetField' => ['class' => OptionsetField::class, 'shortName' => 'OptionsetField', 'subclass' => null],
            'GroupedDropdownField' => [
                'class' => GroupedDropdownField::class,
                'shortName' => 'GroupedDropdownField',
                'subclass' => null,
            ],
            'NumericField' => ['class' => NumericField::class, 'shortName' => 'NumericField', 'subclass' => null],
            'LiteralField' => ['class' => LiteralField::class, 'shortName' => 'LiteralField', 'subclass' => null],
            'CheckboxSetField' => [
                'class' => CheckboxSetField::class,
                'shortName' => 'CheckboxSetField',
                'subclass' => null,
            ],
            'ListboxField' => ['class' => ListboxField::class, 'shortName' => 'ListboxField', 'subclass' => null],
            'LookupField' => ['class' => LookupField::class, 'shortName' => 'LookupField', 'subclass' => null],
            'SearchableLookupField' => [
                'class' => SearchableLookupField::class,
                'shortName' => 'LookupField',
                'subclass' => null,
            ],
            'EmailField' => ['class' => EmailField::class, 'shortName' => 'EmailField', 'subclass' => null],
            'UrlField' => ['class' => UrlField::class, 'shortName' => 'UrlField', 'subclass' => null],
            'CurrencyField' => ['class' => CurrencyField::class, 'shortName' => 'CurrencyField', 'subclass' => null],
            'CurrencyField_Readonly' => [
                'class' => CurrencyField_Readonly::class,
                'shortName' => 'CurrencyField',
                'subclass' => null,
            ],
            'CurrencyField_Disabled' => [
                'class' => CurrencyField_Disabled::class,
                'shortName' => 'CurrencyField',
                'subclass' => null,
            ],
            'MoneyField' => ['class' => MoneyField::class, 'shortName' => 'MoneyField', 'subclass' => null],
            'DateField' => ['class' => DateField::class, 'shortName' => 'DateField', 'subclass' => null],
            'DateField_Disabled' => ['class' => DateField_Disabled::class, 'shortName' => 'DateField', 'subclass' => null],
            'TimeField' => ['class' => TimeField::class, 'shortName' => 'TimeField', 'subclass' => null],
            'TimeField_Readonly' => ['class' => TimeField_Readonly::class, 'shortName' => 'TimeField', 'subclass' => null],
            'DatetimeField' => ['class' => DatetimeField::class, 'shortName' => 'DatetimeField', 'subclass' => null],
            'HeaderField' => ['class' => HeaderField::class, 'shortName' => 'HeaderField', 'subclass' => null],
            'LabelField' => ['class' => LabelField::class, 'shortName' => 'LabelField', 'subclass' => null],
            'HTMLReadonlyField' => [
                'class' => HTMLReadonlyField::class,
                'shortName' => 'HtmlReadonlyField',
                'subclass' => RegistryHtmlReadonlyField::class,
            ],
            'HTMLEditorField_Readonly' => [
                'class' => HTMLEditorField_Readonly::class,
                'shortName' => 'HtmlReadonlyField',
                'subclass' => null,
            ],
        ];
    }

    #[DataProvider('provideShippedCoreFieldEntries')]
    public function testShippedCoreFieldEntries(string $class, string $shortName, ?string $subclass): void
    {
        $registry = ComponentRegistry::create();
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $pattern = '#^' . preg_quote($base . $shortName . '.js', '#') . '(\?h=[0-9a-f]{12})?$#';
        $this->assertMatchesRegularExpression($pattern, (string) $registry->resolveField($class::create('F', 'F')));
        if ($subclass !== null) {
            $this->assertNull($registry->resolveField($subclass::create('F')));
        }
    }

    public function testShippedListPickerAndSearchableDropdownEntries(): void
    {
        $registry = ComponentRegistry::create();
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $expected = [
            ApiSinglePicker::class => 'ApiSinglePicker.js',
            ApiMultiPicker::class => 'ApiMultiPicker.js',
            ApiTreePicker::class => 'ApiTreePicker.js',
        ];
        foreach ($expected as $class => $file) {
            $pattern = '#^' . preg_quote($base . $file, '#') . '(\?h=[0-9a-f]{12})?$#';
            $this->assertMatchesRegularExpression($pattern, (string) $registry->resolveClass($class));
        }
        $pattern = '#^' . preg_quote($base . 'SearchableDropdownField.js', '#') . '(\?h=[0-9a-f]{12})?$#';
        $this->assertMatchesRegularExpression(
            $pattern,
            (string) $registry->resolveField(SearchableDropdownField::create('F', 'F'))
        );
        $this->assertNull($registry->resolveField(SearchableMultiDropdownField::create('F', 'F')));
    }

    public function testShippedPermissionCodesFieldEntry(): void
    {
        $registry = ComponentRegistry::create();
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $pattern = '#^' . preg_quote($base . 'CheckboxSetField.js', '#') . '(\?h=[0-9a-f]{12})?$#';
        $field = PermissionCodesField::create('F', 'F', Group::class, 'GroupID');
        $this->assertMatchesRegularExpression($pattern, (string) $registry->resolveField($field));
        $parent = PermissionCheckboxSetField::create('F', 'F', Group::class, 'GroupID');
        $this->assertNull($registry->resolveField($parent));
    }

    public function testShippedMemberGroupsFieldEntry(): void
    {
        $registry = ComponentRegistry::create();
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $pattern = '#^' . preg_quote($base . 'ListboxField.js', '#') . '(\?h=[0-9a-f]{12})?$#';
        $this->assertMatchesRegularExpression($pattern, (string) $registry->resolveField(MemberGroupsField::create('F', 'F')));
    }

    public function testShippedPasswordEntryFieldEntry(): void
    {
        $registry = ComponentRegistry::create();
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $pattern = '#^' . preg_quote($base . 'PasswordField.js', '#') . '(\?h=[0-9a-f]{12})?$#';
        $field = PasswordEntryField::createFrom(ConfirmedPasswordField::create('Password', 'Password'), 'set-password');
        $this->assertMatchesRegularExpression($pattern, (string) $registry->resolveField($field));
    }

    public function testResolveFieldWithinAParentCompositeField(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [RegistryCompositeField::class => self::RESOURCE . 'comp.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $a = RegistryField::create('A');
        RegistryCompositeField::create($a);
        $b = RegistryField::create('B');
        CompositeField::create($b);
        $c = RegistryField::create('C');
        RegistryCompositeField::create(CompositeField::create($c));
        $this->assertSame($this->unhashed('comp.js'), $registry->resolveField($a));
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField($b));
        $this->assertSame($this->unhashed('comp.js'), $registry->resolveField($c));
    }

    public function testResolveFieldWithinTheRecord(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [RegistryParent::class => self::RESOURCE . 'record.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $field = RegistryField::create('A');
        CompositeField::create($field);
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($field, RegistryParent::create()));
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($field, RegistryGrandChild::create()));
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField($field, Member::create()));
    }

    public function testResolveFieldWithinTheNearestLevelWins(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [
                FieldGroup::class => self::RESOURCE . 'group.js',
                RegistryCompositeField::class => self::RESOURCE . 'comp.js',
                RegistryParent::class => self::RESOURCE . 'record.js',
            ],
        ]);
        $registry = ComponentRegistry::create(false);
        $record = RegistryParent::create();
        $a = RegistryField::create('A');
        FieldGroup::create(RegistryCompositeField::create($a));
        $b = RegistryField::create('B');
        RegistryCompositeField::create(FieldGroup::create($b));
        $c = RegistryField::create('C');
        CompositeField::create($c);
        $this->assertSame($this->unhashed('comp.js'), $registry->resolveField($a, $record));
        $this->assertSame($this->unhashed('group.js'), $registry->resolveField($b, $record));
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($c, $record));
    }

    public static function provideResolveFieldWithinTieGoesToTheMoreSpecificKey(): array
    {
        return [
            'general first' => [
                'within' => [
                    RegistryParent::class => self::RESOURCE . 'general.js',
                    RegistryChild::class => self::RESOURCE . 'specific.js',
                ],
            ],
            'specific first' => [
                'within' => [
                    RegistryChild::class => self::RESOURCE . 'specific.js',
                    RegistryParent::class => self::RESOURCE . 'general.js',
                ],
            ],
        ];
    }

    #[DataProvider('provideResolveFieldWithinTieGoesToTheMoreSpecificKey')]
    public function testResolveFieldWithinTieGoesToTheMoreSpecificKey(array $within): void
    {
        $this->setEntry(TextField::class, ['component' => self::RESOURCE . 'text.js', 'within' => $within]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame(
            $this->unhashed('specific.js'),
            $registry->resolveField(RegistryField::create('A'), RegistryGrandChild::create())
        );
    }

    public function testResolveFieldWithinMatchBeatsANearerPlainComponent(): void
    {
        $this->setEntry(RegistrySubField::class, ['component' => self::RESOURCE . 'sub.js']);
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [RegistryParent::class => self::RESOURCE . 'record.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $field = RegistrySubField::create('A');
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($field, RegistryParent::create()));
        $this->assertSame($this->unhashed('sub.js'), $registry->resolveField($field));
    }

    public function testResolveFieldExactCoversWithin(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'exact' => true,
            'within' => [RegistryParent::class => self::RESOURCE . 'record.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame(
            $this->unhashed('record.js'),
            $registry->resolveField(TextField::create('X'), RegistryParent::create())
        );
        $this->assertNull($registry->resolveField(RegistryField::create('Y'), RegistryParent::create()));
    }

    public function testResolveFieldWithinWalkSkipsTabAndTabSet(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [
                RegistryTab::class => self::RESOURCE . 'tab.js',
                RegistryTabSet::class => self::RESOURCE . 'tabset.js',
                RegistryParent::class => self::RESOURCE . 'record.js',
            ],
        ]);
        $registry = ComponentRegistry::create(false);
        $field = RegistryField::create('A');
        $tab = RegistryTab::create('Main', $field);
        RegistryTabSet::create('Root', $tab);
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($field, RegistryParent::create()));
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField($field));
    }

    public static function provideForbiddenWithinKeyThrows(): array
    {
        return [
            'tab' => ['key' => Tab::class],
            'tab set' => ['key' => TabSet::class],
            'composite field' => ['key' => CompositeField::class],
            'form field' => ['key' => FormField::class],
        ];
    }

    #[DataProvider('provideForbiddenWithinKeyThrows')]
    public function testForbiddenWithinKeyThrows(string $key): void
    {
        $this->setEntry(RegistryField::class, [
            'component' => self::RESOURCE . 'field.js',
            'within' => [$key => self::RESOURCE . 'w.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        try {
            $registry->resolveClass(RegistryParent::class);
            $this->fail('Expected a LogicException');
        } catch (LogicException $exception) {
            $this->assertStringContainsString($key, $exception->getMessage());
        }
    }

    public function testWithinKeyThatIsNotAClassThrows(): void
    {
        $this->setEntry(RegistryField::class, [
            'component' => self::RESOURCE . 'field.js',
            'within' => ['App\NoSuch\MissingParent' => self::RESOURCE . 'w.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        try {
            $registry->resolveClass(RegistryParent::class);
            $this->fail('Expected a LogicException');
        } catch (LogicException $exception) {
            $this->assertStringContainsString('App\NoSuch\MissingParent', $exception->getMessage());
        }
    }

    public function testCheckedWithinFileResolvesWithItsContentHash(): void
    {
        $this->removeShippedEntries();
        $this->createTemporaryFiles(['comp.js', 'within.js']);
        $this->setEntry(RegistryField::class, [
            'component' => $this->temporaryResource('comp.js'),
            'within' => [RegistryParent::class => $this->temporaryResource('within.js')],
        ]);
        $registry = ComponentRegistry::create(true);
        $url = $registry->resolveField(RegistryField::create('A'), RegistryParent::create());
        $this->assertSame(ImportMapBuilder::create()->urlFor($this->temporaryResource('within.js')), $url);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $url);
    }

    public function testResolveFieldWithASetRegistryClassResolvesThatClassesEntry(): void
    {
        $this->setEntry(RegistryField::class, [
            'component' => self::RESOURCE . 'field.js',
            'exact' => true,
            'within' => [RegistryParent::class => self::RESOURCE . 'record.js'],
        ]);
        $this->setEntry(TextField::class, ['component' => self::RESOURCE . 'text.js']);
        $registry = ComponentRegistry::create(false);
        $field = TextField::create('A')->setRegistryClass(RegistryField::class);
        $this->assertSame($this->unhashed('field.js'), $registry->resolveField($field));
        $this->assertSame($this->unhashed('record.js'), $registry->resolveField($field, RegistryParent::create()));
    }

    public function testResolveFieldWithNoRecordWalksTheParentFieldsOnly(): void
    {
        $this->setEntry(TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'within' => [
                RegistryParent::class => self::RESOURCE . 'record.js',
                RegistryCompositeField::class => self::RESOURCE . 'comp.js',
            ],
        ]);
        $registry = ComponentRegistry::create(false);
        $a = RegistryField::create('A');
        CompositeField::create($a);
        $b = RegistryField::create('B');
        RegistryCompositeField::create($b);
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField($a));
        $this->assertSame($this->unhashed('text.js'), $registry->resolveField($a, null));
        $this->assertSame($this->unhashed('comp.js'), $registry->resolveField($b));
    }

    public function testResolveClassIgnoresWithin(): void
    {
        $this->setEntry(RegistryParent::class, ['within' => [RegistryChild::class => self::RESOURCE . 'w.js']]);
        $this->setEntry(RegistryChild::class, [
            'component' => self::RESOURCE . 'child.js',
            'within' => [RegistryParent::class => self::RESOURCE . 'w2.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $this->assertNull($registry->resolveClass(RegistryParent::class));
        $this->assertSame($this->unhashed('child.js'), $registry->resolveClass(RegistryChild::class));
    }

    public function testResolveRelationNearestEntryInTheClassChainWins(): void
    {
        $this->setEntry(RegistryParent::class, [
            'relations' => ['Rows' => self::RESOURCE . 'parent-rows.js', 'Tags' => self::RESOURCE . 'parent-tags.js'],
        ]);
        $this->setEntry(RegistryChild::class, ['relations' => ['Rows' => self::RESOURCE . 'child-rows.js']]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('parent-rows.js'), $registry->resolveRelation(RegistryParent::class, 'Rows'));
        $this->assertSame($this->unhashed('child-rows.js'), $registry->resolveRelation(RegistryChild::class, 'Rows'));
        $this->assertSame($this->unhashed('child-rows.js'), $registry->resolveRelation(RegistryGrandChild::class, 'Rows'));
        $this->assertSame($this->unhashed('parent-tags.js'), $registry->resolveRelation(RegistryGrandChild::class, 'Tags'));
    }

    public function testResolveRelationSubclassInheritsTheParentEntry(): void
    {
        $this->setEntry(RegistryParent::class, ['relations' => ['Tags' => self::RESOURCE . 'tags.js']]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('tags.js'), $registry->resolveRelation(RegistryChild::class, 'Tags'));
        $this->assertSame($this->unhashed('tags.js'), $registry->resolveRelation(RegistryGrandChild::class, 'Tags'));
    }

    public function testResolveRelationWithNoEntryIsNull(): void
    {
        $this->setEntry(RegistryParent::class, [
            'component' => self::RESOURCE . 'parent.js',
            'relations' => ['Rows' => self::RESOURCE . 'rows.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $this->assertNull($registry->resolveRelation(RegistryParent::class, 'Tags'));
        $this->assertNull($registry->resolveRelation(RegistryChild::class, 'Tags'));
        $this->assertNull($registry->resolveRelation(Member::class, 'Groups'));
        $this->assertSame($this->unhashed('rows.js'), $registry->resolveRelation(RegistryParent::class, 'Rows'));
    }

    public function testRelationsEntryOnANonDataObjectClassThrows(): void
    {
        $this->setEntry(RegistryField::class, [
            'component' => self::RESOURCE . 'field.js',
            'relations' => ['Rows' => self::RESOURCE . 'rows.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        try {
            $registry->resolveClass(RegistryParent::class);
            $this->fail('Expected a LogicException');
        } catch (LogicException $exception) {
            $this->assertStringContainsString(RegistryField::class, $exception->getMessage());
            $this->assertStringContainsString('Rows', $exception->getMessage());
        }
    }

    public static function provideRelationsEntryWithABadNameThrows(): array
    {
        return [
            'has one' => [
                'class' => RegistryRow::class,
                'relation' => 'Parent',
            ],
            'unknown name' => [
                'class' => RegistryParent::class,
                'relation' => 'NoSuchRelation',
            ],
            'db field' => [
                'class' => RegistryParent::class,
                'relation' => 'ClassName',
            ],
        ];
    }

    #[DataProvider('provideRelationsEntryWithABadNameThrows')]
    public function testRelationsEntryWithABadNameThrows(string $class, string $relation): void
    {
        $this->setEntry($class, ['relations' => [$relation => self::RESOURCE . 'editor.js']]);
        $registry = ComponentRegistry::create(false);
        try {
            $registry->resolveClass(RegistryParent::class);
            $this->fail('Expected a LogicException');
        } catch (LogicException $exception) {
            $this->assertStringContainsString($class, $exception->getMessage());
            $this->assertStringContainsString($relation, $exception->getMessage());
        }
    }

    public function testRelationsEntryNamingAHasManyOrManyManyPassesTheCheck(): void
    {
        $this->setEntry(RegistryChild::class, [
            'relations' => ['Rows' => self::RESOURCE . 'rows.js', 'Tags' => self::RESOURCE . 'tags.js'],
        ]);
        $registry = ComponentRegistry::create(false);
        $this->assertSame($this->unhashed('rows.js'), $registry->resolveRelation(RegistryChild::class, 'Rows'));
        $this->assertSame($this->unhashed('tags.js'), $registry->resolveRelation(RegistryChild::class, 'Tags'));
    }

    public function testCheckedRelationFileResolvesWithItsContentHash(): void
    {
        $this->removeShippedEntries();
        $this->createTemporaryFiles(['rows.js']);
        $this->setEntry(RegistryParent::class, ['relations' => ['Rows' => $this->temporaryResource('rows.js')]]);
        $registry = ComponentRegistry::create(true);
        $url = $registry->resolveRelation(RegistryParent::class, 'Rows');
        $this->assertSame(ImportMapBuilder::create()->urlFor($this->temporaryResource('rows.js')), $url);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $url);
    }
}
