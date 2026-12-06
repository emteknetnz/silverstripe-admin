<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\CMSMenu;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;

/**
 * Turns the viewable CMS menu items into the entries of GET /admin/api/admin/menu.
 */
class MenuBuilder
{
    use Injectable;
    use Configurable;

    /**
     * Controller class => ['component' => registered component name, 'resources' => list of module/resource]
     */
    private static array $component_sections = [];

    /**
     * @return array<int, array{code: string, title: string, url: string, type: string}>
     */
    public function build(?Member $member): array
    {
        $sections = static::config()->get('component_sections');
        $items = [];
        foreach (CMSMenu::get_viewable_menu_items($member) as $code => $menuItem) {
            $item = [
                'code' => (string) $code,
                'title' => (string) $menuItem->title,
                'url' => $this->createUrl((string) $menuItem->url),
            ];
            $section = $menuItem->controller ? ($sections[$menuItem->controller] ?? null) : null;
            if (!$menuItem->controller) {
                $item['type'] = 'link';
            } elseif ($section) {
                $item['type'] = 'component';
                $item['component'] = (string) $section['component'];
                $item['resources'] = $this->createResources($section['resources'] ?? []);
            } else {
                $item['type'] = 'placeholder';
            }
            $componentFile = $menuItem->controller ? ComponentRegistry::singleton()->resolveClass($menuItem->controller) : null;
            if ($componentFile) {
                $item['componentFile'] = $componentFile;
            }
            $items[] = $item;
        }
        return $items;
    }

    private function createUrl(string $url): string
    {
        if (str_starts_with($url, '/') || preg_match('#^[a-z][a-z0-9+.-]*://#i', $url)) {
            return $url;
        }
        return Controller::join_links(Director::baseURL(), $url);
    }

    private function createResources(array $addresses): array
    {
        $resources = [];
        foreach ($addresses as $address) {
            [$module, $resource] = array_pad(explode('/', (string) $address, 2), 2, '');
            $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
            if ($entry) {
                $resources[] = [
                    'name' => $address,
                    'title' => (string) $entry->getClassName()::singleton()->i18n_plural_name(),
                    'singleton' => $entry->isSingleton(),
                ];
            }
        }
        return $resources;
    }
}
