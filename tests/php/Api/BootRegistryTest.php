<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryChild;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryCompositeField;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryGrandChild;
use SilverStripe\Admin\Tests\ComponentRegistryTest\RegistryParent;
use SilverStripe\Admin\Tests\Contract\ContractAssertions;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\Forms\TextField;

class BootRegistryTest extends FunctionalTest
{
    use ContractAssertions;

    protected $usesDatabase = true;

    private const FOLDER = 'silverstripe/admin:tests/php/ImportMapBuilderTest/';

    private const MISSING = 'silverstripe/admin:tests/php/ComponentRegistryTest/missing.js';

    public function testBootPayloadMapsAClassToItsComponentUrl(): void
    {
        $this->setEntry(RegistryParent::class, ['component' => self::FOLDER . 'styles.css', 'exact' => true]);
        $this->setEntry(RegistryChild::class, ['component' => self::MISSING]);
        $registry = json_decode($this->getBootPayload(), true)['registry'];
        $this->assertSame($this->hashedUrl('styles.css'), $registry[RegistryParent::class] ?? null);
        $this->assertSame(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/ComponentRegistryTest/missing.js',
            $registry[RegistryChild::class] ?? null
        );
    }

    public function testBootPayloadHoldsTheShippedComponentUrls(): void
    {
        $payload = $this->getBootPayload();
        $registry = json_decode($payload, true)['registry'];
        $this->assertSame(ComponentRegistry::create()->getComponentUrls(), $registry);
        $this->assertStringStartsWith(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField.js',
            $registry[TextField::class] ?? ''
        );
        $this->assertMatchesContract($payload, 'ss-boot');
    }

    public static function provideBootPayloadLeavesOutAClassWithNoComponent(): array
    {
        $file = self::FOLDER . 'styles.css';
        return [
            'only within' => [
                'entry' => ['within' => [RegistryCompositeField::class => $file]],
            ],
            'only extensions' => [
                'entry' => ['extensions' => ['a' => $file]],
            ],
            'only slots' => [
                'entry' => ['slots' => ['form-top' => ['a' => $file]]],
            ],
            'only relations' => [
                'entry' => ['relations' => ['Rows' => $file]],
            ],
            'null component' => [
                'entry' => ['component' => null],
            ],
        ];
    }

    #[DataProvider('provideBootPayloadLeavesOutAClassWithNoComponent')]
    public function testBootPayloadLeavesOutAClassWithNoComponent(array $entry): void
    {
        $this->setEntry(RegistryParent::class, $entry);
        $this->setEntry(RegistryChild::class, ['component' => self::FOLDER . 'module.js']);
        $registry = json_decode($this->getBootPayload(), true)['registry'];
        $this->assertArrayHasKey(RegistryChild::class, $registry);
        $this->assertArrayNotHasKey(RegistryParent::class, $registry);
        $this->assertArrayNotHasKey('declared_slots', $registry);
    }

    public function testComponentUrlsApplyNoInheritance(): void
    {
        $this->setEntry(RegistryParent::class, ['component' => self::FOLDER . 'styles.css']);
        $urls = ComponentRegistry::create()->getComponentUrls();
        $this->assertArrayHasKey(RegistryParent::class, $urls);
        $this->assertArrayNotHasKey(RegistryChild::class, $urls);
        $this->assertArrayNotHasKey(RegistryGrandChild::class, $urls);
    }

    public function testComponentUrlsAreKeyedByTheDeclaredClassName(): void
    {
        $this->setEntry(strtolower(RegistryParent::class), ['component' => self::FOLDER . 'styles.css']);
        $urls = ComponentRegistry::create()->getComponentUrls();
        $this->assertSame($this->hashedUrl('styles.css'), $urls[RegistryParent::class] ?? null);
        $this->assertArrayNotHasKey(strtolower(RegistryParent::class), $urls);
    }

    public function testAnEmptyRegistryIsAnEmptyJsonObject(): void
    {
        foreach (array_keys(Config::inst()->get(ComponentRegistry::class)) as $key) {
            if ($key !== 'declared_slots') {
                Config::modify()->remove(ComponentRegistry::class, $key);
            }
        }
        $this->assertStringContainsString('"registry":{}', $this->getBootPayload());
    }

    private function setEntry(string $class, array $entry): void
    {
        Config::modify()->set(ComponentRegistry::class, $class, $entry);
    }

    private function getBootPayload(): string
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get('admin/pages');
        $this->assertSame(200, $response->getStatusCode());
        preg_match('#<script type="application/json" id="ss-boot">(.*?)</script>#s', $response->getBody(), $matches);
        return $matches[1];
    }

    private function hashedUrl(string $file): string
    {
        $path = 'vendor/silverstripe/admin/tests/php/ImportMapBuilderTest/' . $file;
        return Director::baseURL() . '_resources/' . $path
            . '?h=' . substr(md5_file(Director::baseFolder() . '/' . $path), 0, 12);
    }
}
