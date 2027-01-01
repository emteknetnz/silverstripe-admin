<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use Composer\InstalledVersions;
use LogicException;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\Records\ListFilterOptions;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Extensible;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Versioned\Versioned;
use stdClass;

/**
 * Builds the answer of GET /admin/api.
 */
class ApiRootBuilder
{
    use Configurable;
    use Extensible;
    use Injectable;

    /**
     * The site name of `config.siteName`, unless an extension changes it
     */
    private static string $default_site_name = 'Silverstripe';

    /**
     * @return array<string, mixed>
     */
    public function build(Member $member): array
    {
        $modules = [];
        $registry = ComponentRegistry::singleton();
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if ($entry->isContextOnly() || $entry->isSingleton() || !$entry->canViewCollection($member)) {
                continue;
            }
            $resource = [
                'can' => ['view' => true, 'create' => $entry->canCreate($member)],
                'columns' => $entry->createColumns(),
                'operations' => $this->createOperationNames($entry),
                'collectionOperations' => $this->createCollectionOperations($entry),
                'extensions' => $registry->resolveExtensions($entry->getClassName()),
                'versioned' => $entry->getClassName()::has_extension(Versioned::class),
            ];
            $labels = $this->createOperationLabels($entry);
            if ($labels) {
                $resource['operationLabels'] = $labels;
            }
            $options = $this->createFilterOptions($entry);
            if ($options) {
                $resource['filterOptions'] = $options;
            }
            $modules[$entry->getModule()]['resources'][$entry->getResourceName()] = $resource;
        }
        $config = [
            'baseUrl' => Director::baseURL(),
            'absoluteBaseUrl' => Director::absoluteBaseURL(),
            'adminUrl' => AdminRootController::admin_url(),
            'environment' => Director::get_environment_type(),
            'debugging' => Director::isDev(),
            'member' => ['id' => (int) $member->ID, 'name' => (string) $member->getName()],
            'siteName' => (string) static::config()->get('default_site_name'),
            'logoutUrl' => SecurityToken::create()->addToUrl(
                Controller::join_links(Director::baseURL(), (string) Security::config()->get('logout_url'))
            ),
        ];
        $keys = array_keys($config);
        $this->extend('updateApiRootConfig', $config, $member);
        $added = array_diff(array_keys($config), $keys);
        $removed = array_diff($keys, array_keys($config));
        if ($added || $removed) {
            throw new LogicException(
                'An updateApiRootConfig hook can change the value of a config key but not add or remove one.'
                . ($added ? ' Added: ' . implode(', ', $added) . '.' : '')
                . ($removed ? ' Removed: ' . implode(', ', $removed) . '.' : '')
            );
        }
        return [
            // FunctionalTest swaps SecurityToken::inst() for a null token, so the API owns its instance
            'csrfToken' => SecurityToken::create()->getValue(),
            'version' => (string) InstalledVersions::getPrettyVersion('silverstripe/admin'),
            'config' => $config,
            'modules' => $modules ?: new stdClass(),
        ];
    }

    /**
     * @return string[]
     */
    private function createOperationNames(ServedClass $entry): array
    {
        $definitions = OperationRegistry::singleton()->findForResource($entry->getClassName(), false);
        return array_values(array_unique(array_map(fn (OperationDefinition $definition) => $definition->getName(), $definitions)));
    }

    /**
     * @return array<string, string> By operation name, for the record operations that declare a label
     */
    private function createOperationLabels(ServedClass $entry): array
    {
        $registry = OperationRegistry::singleton();
        $labels = [];
        foreach ($registry->findForResource($entry->getClassName(), false) as $definition) {
            $label = $definition->getLabel();
            if ($label !== null) {
                $class = $registry->findRelatedClass($definition, $entry->getClassName());
                $labels[$definition->getName()] = (string) $class::singleton()->$label();
            }
        }
        return $labels;
    }

    /**
     * @return array<string, array<int, array{value: string, title: string}>> By filter name, for the filters with options
     */
    private function createFilterOptions(ServedClass $entry): array
    {
        $options = [];
        foreach ($entry->getFilters() as $name => $class) {
            if (!is_a($class, ListFilterOptions::class, true)) {
                continue;
            }
            $values = Injector::inst()->get($class)->getOptions();
            if ($values) {
                $options[$name] = $values;
            }
        }
        return $options;
    }

    /**
     * @return array<int, array{name: string, needsBody: bool}>
     */
    private function createCollectionOperations(ServedClass $entry): array
    {
        $operations = [];
        foreach (OperationRegistry::singleton()->findForResource($entry->getClassName(), true) as $definition) {
            $operations[$definition->getName()] = ['name' => $definition->getName(), 'needsBody' => $definition->needsBody()];
        }
        return array_values($operations);
    }
}
