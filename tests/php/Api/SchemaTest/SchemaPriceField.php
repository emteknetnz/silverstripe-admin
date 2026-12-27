<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\MoneyField;

/**
 * The stock money field has a schema type that is not in the contract
 */
class SchemaPriceField extends MoneyField implements TestOnly
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_CUSTOM;
}
