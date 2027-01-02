<?php

namespace SilverStripe\Admin\Forms;

use SilverStripe\Forms\Form;

/**
 * A RecordlessFormFactory that answers facts which the server builds from the valid values of its form
 */
interface BuildsAttributes
{
    /**
     * Called only with a form that has loaded its values and passed validation.
     * An ApiException that it throws is the answer.
     *
     * @param array $context The context of getForm()
     * @return array<string, string|int|float|null> A null or '' entry is left out of the answer
     */
    public function buildAttributes(Form $form, array $context): array;
}
