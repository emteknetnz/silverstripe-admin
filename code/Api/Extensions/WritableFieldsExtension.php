<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Extensions;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Records\ApiKeyMapper;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Core\Extension;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;

/**
 * The default getApiWritableFields(): the API keys of the model fields that are present and writable in the record's
 * form for the member. A model that defines the method itself wins, because an extension method is only called when
 * the class has none.
 *
 * @extends Extension<DataObject>
 */
class WritableFieldsExtension extends Extension
{
    /**
     * @param string $variant The form variant, '' for the content form
     * @param bool $isReadOnlyListIgnored Whether the variant's read_only list is left out, for the check of an operation
     * @return string[] API keys
     */
    public function getApiWritableFields(Member $member, string $variant = '', bool $isReadOnlyListIgnored = false): array
    {
        $record = $this->getOwner();
        $entry = ResourceRegistry::singleton()->findForClass($record::class);
        if (!$entry) {
            return [];
        }
        $context = ApiContext::create($member, $entry, $record, false, $variant, $isReadOnlyListIgnored);
        // Rules in getCMSFields() and updateCMSFields() read Permission::check() of the current user
        $previousUser = Security::getCurrentUser();
        Security::setCurrentUser($member);
        try {
            $form = ServedFormFactory::singleton()->createForm($context, Controller::curr());
        } finally {
            Security::setCurrentUser($previousUser);
        }
        $map = ApiKeyMapper::singleton()->map($form);
        $keys = [];
        foreach ($form->Fields()->getDataFields(true) as $field) {
            $name = preg_replace('/\[\]$/', '', $field->getName());
            if (isset($map[$name]) && !$field instanceof GridField && !$field->isReadonly() && !$field->isDisabled()) {
                $keys[] = $map[$name];
            }
        }
        return $keys;
    }
}
