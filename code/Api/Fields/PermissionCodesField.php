<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\FormField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataObjectInterface;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;
use SilverStripe\Security\PermissionCheckboxSetField;

/**
 * A PermissionCheckboxSetField that the schema names as a CheckboxSetField. Its value is the list of codes the record
 * holds directly, and its source marks the codes that are disabled and the reasons a code is inherited.
 */
class PermissionCodesField extends PermissionCheckboxSetField
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_MULTISELECT;

    protected $schemaComponent = 'CheckboxSetField';

    private ?DataObject $record = null;

    public static function createFrom(PermissionCheckboxSetField $original, DataObject $record): static
    {
        $field = new static(
            $original->getName(),
            $original->Title(),
            $original->managedClass,
            $original->filterField,
            $record instanceof Group ? $record : null
        );
        $field->setHiddenPermissions($original->getHiddenPermissions());
        $field->record = $record;
        return $field;
    }

    /**
     * Takes a list of codes, or the has_many list of rows that a form loads from a record. The value is kept as
     * code => true, which PermissionCheckboxSetField::saveInto() reads.
     */
    public function setValue($value, $data = null)
    {
        if ($value === null && $data instanceof DataObject) {
            // Form::loadDataFrom() reads a has_many through __get(), which gives null
            $value = $data->{$this->getName()}();
        }
        if ($value instanceof SS_List) {
            $value = $value->column('Code');
        }
        if (is_array($value) && array_is_list($value)) {
            $value = array_fill_keys(array_filter($value, 'is_string'), true);
        }
        return parent::setValue($value ?: [], $data);
    }

    /**
     * Read from the record, because the representation builds this field without loading a form's data into it.
     *
     * @return string[] The codes assigned directly, without the inherited ones
     */
    public function getApiValue(): array
    {
        $inherited = $this->findInheritedCodes();
        $codes = $this->record ? $this->record->{$this->getName()}()->column('Code') : [];
        return array_values(array_filter($codes, fn (string $code) => !isset($inherited[$code])));
    }

    /**
     * Refuses a value that a save would discard, before anything is written.
     *
     * @throws ApiException 422 value_not_allowed
     */
    public function checkApiValue(mixed $value): void
    {
        $allowed = [];
        foreach ($this->createSource() as $item) {
            if (!$item['disabled']) {
                $allowed[] = $item['value'];
            }
        }
        $isAllowed = is_array($value) && array_is_list($value);
        foreach ($isAllowed ? $value : [] as $code) {
            $isAllowed = $isAllowed && is_string($code) && in_array($code, $allowed, true);
        }
        if (!$isAllowed) {
            throw new ApiException(
                422,
                'value_not_allowed',
                _t(__CLASS__ . '.VALUE_NOT_ALLOWED', 'The value must be a list of permission codes that this field offers.'),
                $this->getName()
            );
        }
    }

    /**
     * Keeps the rows of the codes that are still in the value, so a save of an unchanged value changes nothing. A row
     * for a code the field disables (inherited, or privileged for a user who is not an administrator) is never touched.
     */
    public function saveInto(DataObjectInterface $record): void
    {
        $name = $this->getName();
        if (!$record->ID) {
            $record->write();
        }
        $locked = array_keys($this->findInheritedCodes());
        if (!Permission::check('ADMIN')) {
            $locked = array_merge($locked, (array) Permission::config()->get('privileged_permissions'));
        }
        $offered = [];
        foreach ($this->source as $permissions) {
            $offered = array_merge($offered, array_keys($permissions ?? []));
        }
        $wanted = [];
        foreach (is_iterable($this->value) ? $this->value : [] as $code => $isOn) {
            if ($isOn && in_array($code, $offered, true) && !in_array($code, $locked, true)) {
                $wanted[$code] = true;
            }
        }
        foreach ($record->$name() as $row) {
            if (in_array($row->Code, $locked, true)) {
                continue;
            }
            if (isset($wanted[$row->Code])) {
                unset($wanted[$row->Code]);
            } else {
                $row->delete();
            }
        }
        foreach (array_keys($wanted) as $code) {
            $row = new $this->managedClass();
            $row->{$this->filterField} = $record->ID;
            $row->Code = $code;
            $row->write();
        }
    }

    public function getSchemaStateDefaults()
    {
        $data = parent::getSchemaStateDefaults();
        $data['value'] = $this->getApiValue();
        $data['source'] = $this->createSource();
        return $data;
    }

    // The field stays its own class, read-only, so it keeps serving its value
    public function performReadonlyTransformation()
    {
        $field = clone $this;
        $field->readonly = true;
        return $field; // @phpstan-ignore return.type
    }

    /**
     * @return array<int, array{value: string, title: string, disabled: bool, inherited: string[]}>
     */
    private function createSource(): array
    {
        $inherited = $this->findInheritedCodes();
        $hidden = array_merge($this->hiddenPermissions, (array) Config::inst()->get(Permission::class, 'hidden_permissions'));
        $privileged = Permission::check('ADMIN') ? [] : (array) Permission::config()->get('privileged_permissions');
        $items = [];
        foreach ($this->source as $category => $permissions) {
            foreach ($permissions as $code => $permission) {
                if (in_array($code, $hidden)) {
                    continue;
                }
                $reasons = $inherited[$code] ?? [];
                $items[] = [
                    'value' => (string) $code,
                    'title' => $category . ': ' . $permission['name'],
                    'disabled' => $reasons || in_array($code, $privileged) || $this->readonly,
                    'inherited' => $reasons,
                ];
            }
        }
        return $items;
    }

    /**
     * The reasons for each code that a group gets from its roles, its parents' roles and its parents' own permissions,
     * as PermissionCheckboxSetField::Field() lists them.
     *
     * @return array<string, string[]>
     */
    private function findInheritedCodes(): array
    {
        $group = $this->records?->first();
        if (!$group instanceof Group) {
            return [];
        }
        $inherited = [];
        foreach ($group->Roles() as $role) {
            foreach ($role->Codes() as $code) {
                $inherited[$code->Code][] = _t(
                    'SilverStripe\\Security\\PermissionCheckboxSetField.FromRole',
                    'inherited from role "{title}"',
                    ['title' => $role->Title]
                );
            }
        }
        foreach ($group->getAncestors() as $parent) {
            foreach ($parent->Roles() as $role) {
                foreach ($role->Codes() as $code) {
                    $inherited[$code->Code][] = _t(
                        'SilverStripe\\Security\\PermissionCheckboxSetField.FromRoleOnGroup',
                        'inherited from role "{roletitle}" on group "{grouptitle}"',
                        ['roletitle' => $role->Title, 'grouptitle' => $parent->Title]
                    );
                }
            }
            foreach ($parent->Permissions() as $permission) {
                $inherited[$permission->Code][] = _t(
                    'SilverStripe\\Security\\PermissionCheckboxSetField.FromGroup',
                    'inherited from group "{title}"',
                    ['title' => $parent->Title]
                );
            }
        }
        return $inherited;
    }
}
