<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Forms;

use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Forms\EditorEmailLinkFormFactory;
use SilverStripe\Admin\Forms\EditorExternalLinkFormFactory;
use SilverStripe\Admin\Forms\EditorPhoneLinkFormFactory;
use SilverStripe\Admin\Forms\LinkFormFactory;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Security\Permission;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;
use stdClass;

/**
 * Serves the forms that its link_modal_form_factories config registers for the editor link dialogs, which have no
 * record behind them.
 */
class RecordlessFormHandler
{
    use Configurable;
    use Injectable;

    /**
     * Associative array of form names to form factory classes, for the WYSIWYG link dialogs.
     * Form factories must subclass LinkFormFactory
     */
    private static array $link_modal_form_factories = [
        'EditorExternalLink' => EditorExternalLinkFormFactory::class,
        'EditorEmailLink' => EditorEmailLinkFormFactory::class,
        'EditorPhoneLink' => EditorPhoneLinkFormFactory::class,
    ];

    /**
     * @return array{schema: array, state: array}
     */
    public function createSchema(HTTPRequest $request, string $name, ApiController $controller): array
    {
        $form = $this->createForm($request, $name, $controller);
        return ServedSchemaFactory::singleton()->createFilterSchema($form);
    }

    /**
     * Nothing is stored.
     *
     * @return array{values: array|stdClass} The value of each data field after the form has loaded the body
     */
    public function validate(HTTPRequest $request, string $name, ApiController $controller): array
    {
        $form = $this->createForm($request, $name, $controller);
        $data = $controller->parseJsonBody($request);
        $fields = $this->mapDataFields($form);
        $load = [];
        foreach ($data as $key => $value) {
            $field = $fields[(string) $key] ?? null;
            if (!$field || $field->isReadonly() || $field->isDisabled()) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'This field is not part of the form.'),
                    (string) $key
                );
            }
            $load[$field->getName()] = $value;
        }
        $form->loadDataFrom($load, Form::MERGE_DEFAULT, array_keys($load));
        foreach ($form->validate()->getMessages() as $message) {
            throw new ApiException(
                422,
                'validation_failed',
                strip_tags((string) $message['message']),
                ($message['fieldName'] ?? '') ?: null
            );
        }
        $values = [];
        foreach ($fields as $key => $field) {
            $values[$key] = $field->dataValue();
        }
        return ['values' => $values ?: new stdClass()];
    }

    /**
     * @return array<string, FormField> Each data field by its name without a trailing []
     */
    private function mapDataFields(Form $form): array
    {
        $fields = [];
        foreach ($form->Fields()->dataFields() as $field) {
            $fields[preg_replace('/\[\]$/', '', $field->getName())] = $field;
        }
        return $fields;
    }

    private function createForm(HTTPRequest $request, string $name, RequestHandler $requestHandler): Form
    {
        if (!Permission::checkMember(Security::getCurrentUser(), 'CMS_ACCESS')) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'You need access to the CMS.'));
        }
        $class = $this->getFactories()[$name] ?? null;
        if (!$class) {
            throw ApiController::singleton()->createNotFound();
        }
        // The editor links to the pages that the user edits, so the page field reads the draft stage
        Versioned::set_stage(Versioned::DRAFT);
        $query = $request->getVar('context');
        $query = is_array($query) ? $query : [];
        $itemID = $query['itemID'] ?? '0';
        /** @var LinkFormFactory $factory */
        $factory = Injector::inst()->get($class);
        $form = $factory->getForm($requestHandler, 'ApiForm_forms_' . $name, [
            'RequireLinkText' => filter_var($query['requireLinkText'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'ItemID' => is_string($itemID) && ctype_digit($itemID) ? $itemID : '0',
        ]);
        $form->disableSecurityToken();
        $form->setFormAction(Controller::join_links(
            Director::baseURL(),
            AdminRootController::get_admin_route(),
            'api/admin/forms',
            $name . ':validate'
        ));
        $form->setActions(FieldList::create());
        return $form;
    }

    /**
     * The factory class of each form, by API name: the registered key in lower case with a hyphen before each inner
     * capital, such as editor-external-link for editorExternalLink.
     *
     * @return array<string, string>
     */
    public function getFactories(): array
    {
        $factories = [];
        foreach (static::config()->get('link_modal_form_factories') as $key => $class) {
            if (is_a($class, LinkFormFactory::class, true)) {
                $factories[strtolower((string) preg_replace('/(?<!^)[A-Z]/', '-$0', (string) $key))] = $class;
            }
        }
        return $factories;
    }
}
