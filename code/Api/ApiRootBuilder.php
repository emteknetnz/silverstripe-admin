<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use Composer\InstalledVersions;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Control\Director;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;
use SilverStripe\Security\SecurityToken;
use stdClass;

/**
 * Builds the answer of GET /admin/api.
 */
class ApiRootBuilder
{
    use Injectable;

    /**
     * @return array<string, mixed>
     */
    public function build(Member $member): array
    {
        $modules = [];
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if ($entry->isContextOnly() || $entry->isSingleton() || !$entry->canViewCollection($member)) {
                continue;
            }
            $modules[$entry->getModule()]['resources'][$entry->getResourceName()] = [
                'can' => ['view' => true, 'create' => $entry->canCreate($member)],
                'columns' => $this->createColumns($entry),
                'actions' => $this->createActionNames($entry),
                'collectionActions' => $this->createCollectionActions($entry),
            ];
        }
        return [
            // FunctionalTest swaps SecurityToken::inst() for a null token, so the API owns its instance
            'csrfToken' => SecurityToken::create()->getValue(),
            'version' => (string) InstalledVersions::getPrettyVersion('silverstripe/admin'),
            'config' => [
                'baseUrl' => Director::baseURL(),
                'absoluteBaseUrl' => Director::absoluteBaseURL(),
                'adminUrl' => AdminRootController::admin_url(),
                'environment' => Director::get_environment_type(),
                'debugging' => Director::isDev(),
            ],
            'modules' => $modules ?: new stdClass(),
        ];
    }

    /**
     * @return string[]
     */
    private function createActionNames(ServedClass $entry): array
    {
        $definitions = ActionRegistry::singleton()->findForResource($entry->getClassName(), false);
        return array_values(array_unique(array_map(fn (ActionDefinition $definition) => $definition->getName(), $definitions)));
    }

    /**
     * @return array<int, array{name: string, needsBody: bool}>
     */
    private function createCollectionActions(ServedClass $entry): array
    {
        $actions = [];
        foreach (ActionRegistry::singleton()->findForResource($entry->getClassName(), true) as $definition) {
            $actions[$definition->getName()] = ['name' => $definition->getName(), 'needsBody' => $definition->needsBody()];
        }
        return array_values($actions);
    }

    /**
     * @return array<int, array{name: string, title: string}>
     */
    private function createColumns(ServedClass $entry): array
    {
        $singleton = $entry->getClassName()::singleton();
        $labels = $singleton->summaryFields();
        $columns = [];
        foreach ($entry->getListFields() as $name) {
            $columns[] = ['name' => $name, 'title' => (string) ($labels[$name] ?? $singleton->fieldLabel($name))];
        }
        return $columns;
    }
}
