<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\TextField;

class SchemaUrlField extends TextField implements TestOnly
{
    public function getSchemaDataDefaults()
    {
        $schema = parent::getSchemaDataDefaults();
        $schema['optionUrl'] = $this->Link('lookup');
        $schema['data'] = array_merge($schema['data'], [
            'urlTemplate' => '/somewhere',
            'previewLink' => '/preview',
            'lookupEndpoint' => '/lookup',
            'handler' => $this->Link('lookup'),
            'mode' => 'plain',
        ]);
        return $schema;
    }
}
