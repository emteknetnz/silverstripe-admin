<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Forms;

use LogicException;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Admin\Forms\BuildsAttributes;
use SilverStripe\Admin\Forms\EditorEmailLinkFormFactory;
use SilverStripe\Admin\Forms\EditorExternalLinkFormFactory;
use SilverStripe\Admin\Forms\EditorPhoneLinkFormFactory;
use SilverStripe\Admin\Forms\RecordlessFormFactory;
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
 * Serves the forms that its form_factories config registers, which have no record behind them.
 */
class RecordlessFormHandler
{
    use Configurable;
    use Injectable;

    /**
     * Associative array of form names to classes that implement RecordlessFormFactory
     */
    private static array $form_factories = [
        'EditorExternalLink' => EditorExternalLinkFormFactory::class,
        'EditorEmailLink' => EditorEmailLinkFormFactory::class,
        'EditorPhoneLink' => EditorPhoneLinkFormFactory::class,
    ];

    /**
     * @return array{schema: array, state: array}
     */
    public function createSchema(HTTPRequest $request, string $name, ApiController $controller): array
    {
        [$form] = $this->createForm($request, $name, $controller);
        return ServedSchemaFactory::singleton()->createFilterSchema($form);
    }

    /**
     * Nothing is stored.
     *
     * @return array{
     *     values: array|stdClass,
     *     attributes?: array|stdClass
     * } The value of each data field after the form has loaded the body, and what the factory builds from them
     */
    public function validate(HTTPRequest $request, string $name, ApiController $controller): array
    {
        [$form, $factory, $context] = $this->createForm($request, $name, $controller);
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
        $messages = $form->validate()->getMessages();
        if ($messages) {
            throw ApiException::fromMessages($messages);
        }
        $values = [];
        foreach ($fields as $key => $field) {
            $values[$key] = $field->dataValue();
        }
        $answer = ['values' => $values ?: new stdClass()];
        if ($factory instanceof BuildsAttributes) {
            $attributes = array_filter(
                $factory->buildAttributes($form, $context),
                fn (mixed $value): bool => $value !== null && $value !== ''
            );
            $answer['attributes'] = $attributes ?: new stdClass();
        }
        return $answer;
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

    /**
     * @return array{Form, RecordlessFormFactory, array} The form, its factory and the context that the factory got
     */
    private function createForm(HTTPRequest $request, string $name, RequestHandler $requestHandler): array
    {
        $class = $this->getFactories()[$name] ?? null;
        if (!$class) {
            throw ApiController::singleton()->createNotFound();
        }
        /** @var RecordlessFormFactory $factory */
        $factory = Injector::inst()->get($class);
        if (!Permission::checkMember(Security::getCurrentUser(), $factory->getRequiredPermission())) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'You do not have access to this form.'));
        }
        $context = $this->parseContext($request, $factory);
        // The editor links to the pages that the user edits, so the page field reads the draft stage
        Versioned::set_stage(Versioned::DRAFT);
        $form = $factory->getForm($requestHandler, 'ApiForm_forms_' . $name, $context);
        if (!$form) {
            throw ApiController::singleton()->createNotFound();
        }
        $form->disableSecurityToken();
        $form->setFormAction(Controller::join_links(
            Director::baseURL(),
            AdminRootController::get_admin_route(),
            'api/admin/forms',
            $name . ':validate'
        ));
        $form->setActions(FieldList::create());
        return [$form, $factory, $context];
    }

    /**
     * @return array<string, bool|int|string> Each declared key of the factory, by its name in the PHP context
     */
    private function parseContext(HTTPRequest $request, RecordlessFormFactory $factory): array
    {
        $query = $request->getVar('context') ?? [];
        if (!is_array($query)) {
            throw $this->createInvalidContext();
        }
        $keys = $factory->getContextKeys();
        $context = [];
        foreach ($keys as $key) {
            $context[$key['name']] = match ($key['type']) {
                'bool' => false,
                'int' => 0,
                'string' => '',
            };
        }
        foreach ($query as $apiKey => $value) {
            $key = $keys[$apiKey] ?? null;
            if (!$key) {
                // Jig sabotage switch, removed before the pull requests (see Sabotage)
                if (Sabotage::isOn('form-context-unchecked')) {
                    continue;
                }
                throw $this->createInvalidContext();
            }
            $isValid = is_string($value) && match ($key['type']) {
                'bool' => in_array($value, ['0', '1', 'false', 'true'], true),
                'int' => ctype_digit($value),
                'string' => true,
            };
            if (!$isValid) {
                throw $this->createInvalidContext();
            }
            $context[$key['name']] = match ($key['type']) {
                'bool' => $value === '1' || $value === 'true',
                'int' => (int) $value,
                'string' => $value,
            };
        }
        return $context;
    }

    private function createInvalidContext(): ApiException
    {
        return new ApiException(
            400,
            'invalid_filter',
            _t(__CLASS__ . '.INVALID_CONTEXT', 'The context is not valid for this form.')
        );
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
        foreach (static::config()->get('form_factories') as $key => $class) {
            if (!is_a($class, RecordlessFormFactory::class, true)) {
                throw new LogicException("$class in form_factories must implement " . RecordlessFormFactory::class);
            }
            $factories[strtolower((string) preg_replace('/(?<!^)[A-Z]/', '-$0', (string) $key))] = $class;
        }
        return $factories;
    }
}
