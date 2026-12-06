<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Forms\LinkFormFactory;
use SilverStripe\Admin\ModalController;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Permission;
use SilverStripe\Security\Security;

/**
 * Serves the forms that ModalController registers for the editor link dialogs, which have no record behind them.
 */
class RecordlessFormHandler
{
    use Injectable;

    public function createSchema(HTTPRequest $request, string $name, RequestHandler $controller): array
    {
        $form = $this->createForm($request, $name, $controller);
        return ServedSchemaFactory::singleton()->createSchema(
            $form,
            (string) $request->getHeader('X-Formschema-Request'),
            $this->createLink($name),
            true
        );
    }

    /**
     * @param array $data The decoded JSON object
     * @return array{values: array} Nothing is stored
     */
    public function validate(HTTPRequest $request, string $name, array $data, RequestHandler $controller): array
    {
        $form = $this->createForm($request, $name, $controller);
        $names = array_map('strval', array_keys($data));
        foreach ($names as $key) {
            $field = $form->Fields()->dataFieldByName($key);
            if (!$field || $field->isReadonly() || $field->isDisabled()) {
                throw new ApiException(422, 'field_not_writable', 'This field is not part of the form.', $key);
            }
        }
        $form->loadDataFrom($data, Form::MERGE_DEFAULT, $names);
        foreach ($form->validate()->getMessages() as $message) {
            $field = $message['fieldName'] ?? null;
            throw new ApiException(422, 'validation_failed', strip_tags((string) $message['message']), $field ?: null);
        }
        $values = [];
        foreach ($form->Fields()->dataFields() as $field) {
            $values[$field->getName()] = $field->dataValue();
        }
        return ['values' => $values];
    }

    /**
     * The name is the registered key with a hyphen before each inner capital, such as editor-external-link.
     */
    private function createForm(HTTPRequest $request, string $name, RequestHandler $controller): Form
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        if (!Permission::checkMember($member, 'CMS_ACCESS')) {
            throw new ApiException(403, 'forbidden', 'You need access to the CMS.');
        }
        $class = $this->findFactoryClass($name);
        if (!$class) {
            throw RecordResolver::singleton()->createNotFound();
        }
        $query = $request->getVar('context');
        $query = is_array($query) ? $query : [];
        $itemID = $query['itemID'] ?? '0';
        /** @var LinkFormFactory $factory */
        $factory = Injector::inst()->get($class);
        $form = $factory->getForm($controller, 'ApiForm_forms_' . $name, [
            'RequireLinkText' => filter_var($query['requireLinkText'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'ItemID' => is_string($itemID) && ctype_digit($itemID) ? $itemID : '0',
        ]);
        $form->disableSecurityToken();
        $form->setFormAction($this->createLink($name) . ':validate');
        $form->setActions(FieldList::create());
        return $form;
    }

    private function createLink(string $name): string
    {
        return ApiController::singleton()->Link('admin/forms/' . $name);
    }

    private function findFactoryClass(string $name): ?string
    {
        foreach (ModalController::config()->get('link_modal_form_factories') as $key => $class) {
            $kebab = strtolower(preg_replace('/(?<=[a-z0-9])(?=[A-Z])/', '-', (string) $key));
            if ($kebab === $name && is_a($class, LinkFormFactory::class, true)) {
                return $class;
            }
        }
        return null;
    }
}
