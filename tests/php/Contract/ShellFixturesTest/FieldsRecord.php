<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property string $Description
 * @property bool $IsAvailable
 * @property string $Category
 * @property int $Stock
 * @method HasManyList<FieldsRow> Rows()
 * @method ManyManyList<FieldsTag> Tags()
 */
class FieldsRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ShellFixturesTest_FieldsRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Description' => 'Text',
        'IsAvailable' => 'Boolean',
        'Category' => 'Enum("Alpha,Beta,Gamma","Alpha")',
        'Stock' => 'Int',
    ];

    private static array $has_many = [
        'Rows' => FieldsRow::class,
    ];

    private static array $many_many = [
        'Tags' => FieldsTag::class,
    ];

    public function getCMSFields()
    {
        $fields = parent::getCMSFields();
        $fields->removeByName(['Rows', 'Tags']);
        $fields->addFieldsToTab('Root.Main', [
            GridField::create('Rows', 'Rows', $this->Rows()),
            GridField::create('Tags', 'Tags', $this->Tags()),
        ]);
        return $fields;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if (trim((string) $this->Title) === '') {
            $result->addFieldError('Title', 'Title is required');
        }
        return $result;
    }

    public function canView($member = null): bool
    {
        return Permission::check('CMS_ACCESS_' . FieldsAdmin::class, 'any', $member);
    }

    public function canEdit($member = null)
    {
        return parent::canEdit($member);
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
