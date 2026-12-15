<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use SilverStripe\Dev\SapphireTest;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormTemplateHelper;

class ProbeFormTest extends SapphireTest
{
    public function testTheSwappedFormClassKeepsTheStockHtmlId(): void
    {
        $form = Form::create(null, 'ItemEditForm', FieldList::create(), FieldList::create());
        $this->assertSame('Form_ItemEditForm', FormTemplateHelper::create()->generateFormID($form));
    }

    public function testAnExplicitHtmlIdWins(): void
    {
        $form = Form::create(null, 'ItemEditForm', FieldList::create(), FieldList::create());
        $form->setHTMLID('custom');
        $this->assertSame('custom', FormTemplateHelper::create()->generateFormID($form));
    }
}
