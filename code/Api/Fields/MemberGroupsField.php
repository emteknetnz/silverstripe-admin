<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Forms\ListboxField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataObjectInterface;

/**
 * The groups field of a member form, named by its API key. Member::getCMSFields() offers DirectGroups, and the
 * Groups() of a member lists the inherited groups too, so this field reads and saves the direct groups only.
 */
class MemberGroupsField extends ListboxField
{
    private ?DataObject $record = null;

    public static function createFrom(ListboxField $original, DataObject $record): static
    {
        $field = new static('Groups', $original->Title(), $original->getSource());
        $field->record = $record;
        return $field;
    }

    public function setValue($value, $obj = null)
    {
        if ($obj instanceof DataObject) {
            $value = $obj->DirectGroups()->column('ID');
            $obj = null;
        }
        return parent::setValue($value, $obj);
    }

    public function saveInto(DataObjectInterface $record): void
    {
        $record->DirectGroups()->setByIDList($this->getValueArray());
    }

    /**
     * Read from the record, because the representation builds this field without loading a form's data into it.
     *
     * @return int[]
     */
    public function getApiValue(): array
    {
        return $this->record ? array_map('intval', $this->record->DirectGroups()->column('ID')) : [];
    }

    // The field stays its own class, read-only, so it keeps serving its value to the representation
    public function performReadonlyTransformation()
    {
        $field = clone $this;
        $field->readonly = true;
        return $field; // @phpstan-ignore return.type
    }
}
