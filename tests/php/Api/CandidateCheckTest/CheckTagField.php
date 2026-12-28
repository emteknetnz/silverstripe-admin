<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\Core\Validation\FieldValidation\MultiOptionFieldValidator;
use SilverStripe\Core\Validation\FieldValidation\OptionFieldValidator;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\ListboxField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObjectInterface;

/**
 * A tag field whose option validators are off, so only the candidate check judges an ID
 */
class CheckTagField extends ListboxField implements TestOnly
{
    private static array $field_validators = [
        OptionFieldValidator::class => null,
        MultiOptionFieldValidator::class => null,
    ];

    protected $schemaComponent = 'TagField';

    public function __construct(string $name, ?string $title)
    {
        parent::__construct($name, $title, CheckTagField::activeLabels()->map('ID', 'Title'));
    }

    public function getOptionSource(?array $ids = null): DataList
    {
        CheckRecord::$sourceCalls[] = $ids;
        return CheckTagField::activeLabels();
    }

    public function saveApiIDs(DataObjectInterface $record, array $ids): void
    {
        $name = $this->getName();
        $record->$name()->setByIDList($ids);
    }

    private static function activeLabels(): DataList
    {
        return CheckLabel::get()->filter('IsActive', true);
    }
}
