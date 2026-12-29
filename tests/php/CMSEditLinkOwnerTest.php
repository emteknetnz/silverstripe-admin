<?php

namespace SilverStripe\Admin\Tests;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\CMSEditLinkExtensionTest\BasicNestedObject;
use SilverStripe\Admin\Tests\CMSEditLinkExtensionTest\CMSEditModelAdmin;
use SilverStripe\Admin\Tests\CMSEditLinkExtensionTest\ManagedDataObject;
use SilverStripe\Admin\Tests\CMSEditLinkExtensionTest\NestedObject;
use SilverStripe\Admin\Tests\CMSEditLinkExtensionTest\PolymorphicNestedObject;
use SilverStripe\Admin\Tests\CMSEditLinkOwnerTest\FormlessSection;
use SilverStripe\Admin\Tests\CMSEditLinkOwnerTest\ItemOfSection;
use SilverStripe\Admin\Tests\CMSEditLinkOwnerTest\SectionOfPage;
use SilverStripe\CMS\Tests\CMSEditLinkExtensionTest\BelongsToPage;
use SilverStripe\CMS\Tests\CMSEditLinkExtensionTest\PageWithChild;
use SilverStripe\Dev\SapphireTest;

class CMSEditLinkOwnerTest extends SapphireTest
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        SectionOfPage::class,
        FormlessSection::class,
        ItemOfSection::class,
        PageWithChild::class,
        BelongsToPage::class,
        ManagedDataObject::class,
        BasicNestedObject::class,
        NestedObject::class,
        PolymorphicNestedObject::class,
    ];

    protected static $extra_controllers = [
        CMSEditModelAdmin::class,
    ];

    private function createPageWithChild(): PageWithChild
    {
        $page = PageWithChild::create(['Title' => 'Owner']);
        $page->write();
        return $page;
    }

    private function createSection(int $parentID, string $class = SectionOfPage::class): SectionOfPage
    {
        $section = $class::create(['ParentID' => $parentID]);
        $section->write();
        return $section;
    }

    private function createItem(array $values = []): ItemOfSection
    {
        $item = ItemOfSection::create($values);
        $item->write();
        return $item;
    }

    public function testAnObjectOfAPageHasTheLinkOfThePage(): void
    {
        $page = $this->createPageWithChild();
        $child = BelongsToPage::create(['ParentID' => $page->ID]);
        $child->write();
        $url = "http://localhost/admin/pages/edit/$page->ID";
        $this->assertSame($url, $page->getCMSEditLinkForManagedDataObject($child, 'Parent'));
        $this->assertSame($url, $child->getCMSEditLink());
    }

    public function testAnObjectTwoLevelsBelowAPageHasTheLinkOfThePage(): void
    {
        $page = $this->createPageWithChild();
        $section = $this->createSection($page->ID);
        $item = $this->createItem(['SectionID' => $section->ID]);
        $this->assertSame("http://localhost/admin/pages/edit/$page->ID", $item->getCMSEditLink());
    }

    public static function provideTheLinkIsTheSameForEachRelation(): array
    {
        return [
            'has_many without dot notation' => [
                'relation' => 'ThirdOne',
            ],
            'has_many that names Parent' => [
                'relation' => 'Parent',
            ],
            'has_many that names another has_one' => [
                'relation' => 'AnotherOfTheSameClass',
            ],
        ];
    }

    #[DataProvider('provideTheLinkIsTheSameForEachRelation')]
    public function testTheLinkIsTheSameForEachRelation(string $relation): void
    {
        $root = ManagedDataObject::create();
        $root->write();
        $nested = NestedObject::create();
        $nested->write();
        $this->assertSame(
            "http://localhost/admin/cms-edit-test/belongsHere/EditForm/field/belongsHere/item/$root->ID",
            $root->getCMSEditLinkForManagedDataObject($nested, $relation)
        );
    }

    public function testTheLinkBuildsNoFormOfTheOwner(): void
    {
        $page = $this->createPageWithChild();
        $section = $this->createSection($page->ID, FormlessSection::class);
        $item = $this->createItem(['SectionID' => $section->ID]);
        $this->assertSame(
            "http://localhost/admin/pages/edit/$page->ID",
            $section->getCMSEditLinkForManagedDataObject($item, 'Section')
        );
    }

    public function testAnObjectWhoseOwnerHasNoLinkHasNone(): void
    {
        $section = $this->createSection(0);
        $item = $this->createItem(['SectionID' => $section->ID]);
        $this->assertNull($section->getCMSEditLink());
        $this->assertNull($item->getCMSEditLink());
    }

    public function testAnObjectThatNoHasManyOfTheOwnerNamesIsRefused(): void
    {
        $page = $this->createPageWithChild();
        $item = $this->createItem();
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('Could not produce an edit link for the passed object.');
        $page->getCMSEditLinkForManagedDataObject($item, 'Section');
    }

    public function testAHasManyThatNamesAnotherHasOneDoesNotHoldTheObject(): void
    {
        $page = $this->createPageWithChild();
        $section = $this->createSection($page->ID);
        $item = $this->createItem(['RelatedID' => $section->ID]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('Could not produce an edit link for the passed object.');
        $section->getCMSEditLinkForManagedDataObject($item, 'Related');
    }
}
