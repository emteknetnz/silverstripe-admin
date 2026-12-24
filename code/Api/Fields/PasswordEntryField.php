<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Forms\FormField;

/**
 * Stands in for the password field of a member form. It holds no value of the record and names the operation that its
 * own button runs in data.password, and the strength check in data.helper ("security-admin.md" -> "Passwords").
 */
class PasswordEntryField extends FormField
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_STRUCTURAL;

    protected $schemaComponent = 'PasswordField';

    private string $operation = '';

    /**
     * @param string $operation change-password or set-password
     */
    public static function createFrom(FormField $field, string $operation): static
    {
        $entry = new static($field->getName(), $field->Title());
        $entry->operation = $operation;
        return $entry;
    }

    public function hasData()
    {
        return false;
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['data']['password'] = ['operation' => $this->operation];
        $data['data']['helper'] = ['kind' => 'password', 'operation' => 'password-strength'];
        return $data;
    }

    /**
     * A read-only form keeps the entry as it is
     */
    public function performReadonlyTransformation()
    {
        return clone $this;
    }
}
