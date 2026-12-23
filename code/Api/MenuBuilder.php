<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\CMSMenu;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Member;

/**
 * Turns the viewable CMS menu items into the entries of GET /admin/api/admin/menu.
 */
class MenuBuilder
{
    use Injectable;
    use Configurable;

    /**
     * Controller classes of the ModelAdmins that the API serves. Each gives a `model` entry.
     *
     * @var string[]
     */
    private static array $served_model_admins = [];

    /**
     * Controller class => list of `<module>/<resource>` addresses that a `placeholder` entry offers: served classes, and
     * resource handlers that are a TitledResourceHandler.
     *
     * @var array<string, string[]>
     */
    private static array $section_resources = [];

    /**
     * @return array<int, array{code: string, title: string, url: string, type: string}>
     */
    public function build(?Member $member): array
    {
        $items = [];
        foreach (CMSMenu::get_viewable_menu_items($member) as $code => $menuItem) {
            $controller = $menuItem->controller ? (string) $menuItem->controller : '';
            $item = [
                'code' => (string) $code,
                'title' => (string) $menuItem->title,
                'url' => $this->createUrl((string) $menuItem->url, $controller !== ''),
            ];
            if ($controller === '') {
                $item['type'] = 'link';
                $items[] = $item;
                continue;
            }
            $componentFile = ComponentRegistry::singleton()->resolveClass($controller);
            if ($componentFile !== null) {
                $item['componentFile'] = $componentFile;
            }
            if (in_array($controller, static::config()->get('served_model_admins'), true)) {
                $item['type'] = 'model';
                $item['resources'] = $this->createModelResources($controller);
            } else {
                $item['type'] = 'placeholder';
                $resources = $this->createSectionResources(
                    (array) (static::config()->get('section_resources')[$controller] ?? [])
                );
                if ($resources) {
                    $item['resources'] = $resources;
                }
            }
            $items[] = $item;
        }
        return $items;
    }

    private function createUrl(string $url, bool $isSection): string
    {
        if (!str_starts_with($url, '/') && !preg_match('#^[a-z][a-z0-9+.-]*://#i', $url)) {
            $url = Controller::join_links(Director::baseURL(), $url);
        }
        return $isSection && !str_ends_with($url, '/') ? $url . '/' : $url;
    }

    /**
     * The served managed models of a ModelAdmin, in its order, titled as its tabs are.
     */
    private function createModelResources(string $adminClass): array
    {
        $resources = [];
        foreach (singleton($adminClass)->getManagedModels() as $spec) {
            $entry = ResourceRegistry::singleton()->findForClass((string) $spec['dataClass']);
            if ($entry) {
                $resources[] = [
                    'name' => $entry->getResourceName(),
                    'title' => (string) $spec['title'],
                    'singular' => (string) singleton($entry->getClassName())->i18n_singular_name(),
                    'module' => $entry->getModule(),
                ];
            }
        }
        return $resources;
    }

    private function createSectionResources(array $addresses): array
    {
        $resources = [];
        foreach ($addresses as $address) {
            [$module, $name] = array_pad(explode('/', (string) $address, 2), 2, '');
            $entry = ResourceRegistry::singleton()->findByAddress($module, $name);
            if ($entry) {
                $resources[] = [
                    'name' => $entry->getResourceName(),
                    'title' => (string) singleton($entry->getClassName())->i18n_plural_name(),
                    'singular' => (string) singleton($entry->getClassName())->i18n_singular_name(),
                    'module' => $entry->getModule(),
                ];
                continue;
            }
            $handlerClass = ModuleRouteRegistry::singleton()->findResourceHandler($module, $name);
            $handler = $handlerClass ? Injector::inst()->get($handlerClass) : null;
            if ($handler instanceof TitledResourceHandler) {
                $title = $handler->getResourceTitle();
                $resources[] = ['name' => $name, 'title' => $title, 'singular' => $title, 'module' => $module];
            }
        }
        return $resources;
    }
}
