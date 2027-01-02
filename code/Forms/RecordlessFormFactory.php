<?php

namespace SilverStripe\Admin\Forms;

use SilverStripe\Forms\FormFactory;

/**
 * A factory of a form with no record behind it, which RecordlessFormHandler serves
 */
interface RecordlessFormFactory extends FormFactory
{
    /**
     * The context that the form takes from a request. The factory gets each of these keys and no other.
     *
     * @return array<string, array{
     *     name: string,
     *     type: 'bool'|'int'|'string'
     * }> By API key. "name" is the key of the context of getForm()
     */
    public function getContextKeys(): array;

    /**
     * The permission code that a user needs to use the form
     */
    public function getRequiredPermission(): string;
}
