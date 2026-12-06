<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Forms\ReadonlyField;

/**
 * Stands in for a data field whose class has no schema form, because FormSchema refuses a whole form for one.
 */
class UnsupportedField extends ReadonlyField
{
    protected $schemaComponent = 'ApiUnsupportedField';

    private string $originalClassName = '';

    private bool $isSecret = false;

    /**
     * A secret field never holds or shows a value, such as a password hash that loadDataFrom() would put in it.
     */
    public function setIsSecret(bool $isSecret): static
    {
        $this->isSecret = $isSecret;
        return $this;
    }

    public function isSecret(): bool
    {
        return $this->isSecret;
    }

    public function setValue($value, $data = null)
    {
        return parent::setValue($this->isSecret ? null : $value, $data);
    }

    public function setOriginalClassName(string $originalClassName): static
    {
        $this->originalClassName = $originalClassName;
        return $this;
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['data']['unsupported'] = ['className' => $this->originalClassName];
        return $data;
    }
}
