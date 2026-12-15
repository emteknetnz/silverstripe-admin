<?php

namespace SilverStripe\Admin\Dev\Probe;

use SilverStripe\Forms\Form;

/**
 * Dev-only: records the name of each form built during a request in the probe summary.
 * The HTML ID keeps the "Form_" prefix, which comes from the class short name, so the swap changes no markup.
 */
class ProbeForm extends Form
{
    public function __construct(...$args)
    {
        parent::__construct(...$args);
        Probe::addToSummary('forms', $this->getName());
    }

    public function getHTMLID()
    {
        return parent::getHTMLID() ?? 'Form_' . str_replace(['.', '/'], '', $this->getName() ?? '');
    }
}
