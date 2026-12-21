<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Forms\FormField;
use SilverStripe\Forms\ReadonlyField;

/**
 * Stands in for a data field whose class has no schema form, because FormSchema refuses a whole form for one.
 */
class UnsupportedField extends ReadonlyField
{
    protected $schemaComponent = 'ApiUnsupportedField';

    private string $originalClassName = '';

    private ?FormField $originalField = null;

    public function setOriginalClassName(string $originalClassName): static
    {
        $this->originalClassName = $originalClassName;
        return $this;
    }

    /**
     * The field this one stands in for, so a picker read can still ask it for its option source
     */
    public function setOriginalField(FormField $originalField): static
    {
        $this->originalField = $originalField;
        return $this;
    }

    public function getOriginalField(): ?FormField
    {
        return $this->originalField;
    }

    public function getOriginalClassName(): string
    {
        return $this->originalClassName;
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['data']['unsupported'] = ['className' => $this->originalClassName];
        return $data;
    }
}
