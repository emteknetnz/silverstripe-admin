<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Forms\TextField;

class SchemaUrlField extends TextField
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
