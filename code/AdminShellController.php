<?php

namespace SilverStripe\Admin;

use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Manifest\ModuleResourceLoader;
use SilverStripe\Security\Security;

/**
 * Serves the one HTML page that hosts the React shell for every /admin URL.
 */
class AdminShellController extends AdminController
{
    private static string|array $required_permission_codes = 'CMS_ACCESS';

    private static array $allowed_actions = [
        'index' => true,
    ];

    public function Link($action = null)
    {
        return Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route(), $action);
    }

    /**
     * Every URL reaches index(). The inherited url_handlers would resolve the first segment to a method name.
     */
    protected function findAction($request)
    {
        $request->match('$*', true);
        return ['rule' => '$*', 'action' => 'index'];
    }

    protected function init()
    {
        parent::init();
        if ($this->getResponse()->isFinished() || $this->canViewRequestedSection()) {
            return;
        }
        $message = _t(AdminController::class . '.PERMALREADY', "I'm sorry, but you can't access that part of the CMS.");
        Security::permissionFailure($this, ['default' => $message, 'alreadyLoggedIn' => $message, 'logInAgain' => $message]);
    }

    /**
     * False when the first path segment is the url_segment of a LeftAndMain section on the menu that the user may not view
     */
    private function canViewRequestedSection(): bool
    {
        $request = $this->getRequest();
        $segment = explode('/', trim($request->remaining(), '/'))[0];
        if ($segment === '') {
            return true;
        }
        foreach (CMSMenu::get_menu_items() as $menuItem) {
            $class = $menuItem->controller;
            if ($class === null || !is_subclass_of($class, LeftAndMain::class)) {
                continue;
            }
            if (Config::forClass($class)->get('url_segment') !== $segment) {
                continue;
            }
            $section = singleton($class);
            $section->setRequest($request);
            return (bool) $section->canView();
        }
        return true;
    }

    public function index(): string
    {
        $builder = ImportMapBuilder::create();
        $importMap = $this->encodeJson($builder->build());
        $boot = $this->encodeJson(['apiUrl' => $this->createApiUrl(), 'routerBase' => $this->createRouterBase(), 'registry' => (object) ComponentRegistry::create()->getComponentUrls()]);
        $head = '<script type="importmap">' . $importMap . '</script>' . "\n"
            . '<link rel="modulepreload" href="' . htmlspecialchars($builder->getAdminUrl()) . '">' . "\n"
            . $this->createStylesheetLink($this->createResourceUrl('silverstripe/admin:client/static/styles/bundle.css'));
        foreach (UserInterface::config()->get('modules') as $module) {
            if (!empty($module['css'])) {
                $head .= $this->createStylesheetLink($builder->urlFor($module['css']));
            }
        }
        $head .= '<script type="application/json" id="ss-boot">' . $boot . '</script>' . "\n";
        $scripts = '';
        foreach (['silverstripe/admin:client/dist/js/i18n.js', 'silverstripe/admin:client/lang/en.js'] as $resource) {
            $scripts .= '<script src="' . htmlspecialchars($this->createResourceUrl($resource)) . '"></script>' . "\n";
        }
        $scripts .= '<script type="module">import { bootShell } from \'@silverstripe/admin\'; bootShell();</script>'
            . "\n";
        return '<!DOCTYPE html>' . "\n"
            . '<html lang="en"><head><meta charset="utf-8"><title>Admin</title>' . "\n"
            . $head
            . '</head>' . "\n"
            . '<body><div id="shell-root"></div>' . "\n"
            . $scripts . '</body></html>';
    }

    private function encodeJson(array $data): string
    {
        return json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
    }

    private function createStylesheetLink(string $url): string
    {
        return '<link rel="stylesheet" href="' . htmlspecialchars($url) . '">' . "\n";
    }

    private function createRouterBase(): string
    {
        return rtrim(Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route()), '/');
    }

    private function createApiUrl(): string
    {
        return $this->createRouterBase() . '/api';
    }

    private function createResourceUrl(string $resource): string
    {
        return ModuleResourceLoader::singleton()->resolveResource($resource)->getURL();
    }
}
