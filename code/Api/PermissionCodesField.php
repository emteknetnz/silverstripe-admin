<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\FormField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;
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
        return $field;
    }

    /**
     * Takes a list of codes, or the has_many list of Permission rows that a form loads from a record. The value is kept
     * as code => true, which PermissionCheckboxSetField::saveInto() reads.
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
     * @return string[] The directly assigned codes, without the inherited ones
     */
    public function getApiValue(): array
    {
        $inherited = $this->findInheritedCodes();
        $codes = array_keys(array_filter((array) $this->value));
        return array_values(array_filter($codes, fn (string $code) => !isset($inherited[$code])));
    }

    public function assertApiValue(mixed $value): void
    {
        if (!is_array($value) || !array_is_list($value)) {
            throw new ApiException(422, 'value_not_allowed', 'The value must be a list of permission codes.', $this->getName());
        }
        $allowed = [];
        foreach ($this->createSource() as $item) {
            if (!$item['disabled']) {
                $allowed[] = $item['value'];
            }
        }
        foreach ($value as $code) {
            if (!is_string($code) || !in_array($code, $allowed, true)) {
                throw new ApiException(422, 'value_not_allowed', 'The value is not a code that this field offers.', $this->getName());
            }
        }
    }

    public function getSchemaStateDefaults()
    {
        $data = parent::getSchemaStateDefaults();
        $data['value'] = $this->getApiValue();
        $data['source'] = $this->createSource();
        return $data;
    }

    public function performReadonlyTransformation()
    {
        $field = clone $this;
        $field->readonly = true;
        return $field;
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
