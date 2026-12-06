<?php

namespace SilverStripe\Admin;

use SilverStripe\Admin\Api\ImportMapBuilder;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Manifest\ModuleResourceLoader;
use SilverStripe\Security\SecurityToken;
use stdClass;

/**
 * Serves the one HTML page that hosts the React shell for every /admin URL that is not under /admin/api.
 */
class AdminShellController extends AdminController
{
    private static string|array $required_permission_codes = 'CMS_ACCESS';

    /**
     * Module resources of scripts that register section components, loaded after the shell script
     */
    private static array $extra_scripts = [];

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

    public function index(): string
    {
        $config = json_encode($this->createClientConfig(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
        $scripts = [
            $this->createResourceUrl('silverstripe/admin:client/dist/js/i18n.js'),
            $this->createResourceUrl('silverstripe/admin:client/lang/en.js'),
            $this->createResourceUrl('silverstripe/admin:client/dist/js/vendor.js'),
            $this->createResourceUrl('silverstripe/admin:client/dist/js/shell.js'),
        ];
        foreach (static::config()->get('extra_scripts') as $resource) {
            $scripts[] = $this->createResourceUrl($resource);
        }
        $css = $this->createResourceUrl('silverstripe/admin:client/dist/styles/bundle.css');
        $builder = ImportMapBuilder::create();
        $jsonFlags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG;
        $importMap = json_encode($builder->build(), $jsonFlags);
        $boot = json_encode(['apiUrl' => $this->createApiUrl(), 'registry' => ComponentRegistry::singleton()->getBootRegistry() ?: new stdClass()], $jsonFlags);
        $head = '<script type="importmap">' . $importMap . '</script>' . "\n"
            . '<link rel="modulepreload" href="' . htmlspecialchars($builder->getAdminFacadeUrl()) . '">' . "\n";
        foreach (UserInterface::config()->get('modules') as $module) {
            if (!empty($module['css'])) {
                $head .= '<link rel="stylesheet" href="' . htmlspecialchars($builder->urlFor($module['css'])) . '">' . "\n";
            }
        }
        $head .= '<script type="application/json" id="ss-boot">' . $boot . '</script>' . "\n";
        $tags = '';
        foreach ($scripts as $url) {
            $tags .= '<script src="' . htmlspecialchars($url) . '"></script>' . "\n";
        }
        return '<!DOCTYPE html>' . "\n"
            . '<html lang="en"><head><meta charset="utf-8"><title>Admin</title>' . "\n"
            . $head
            . '<link rel="stylesheet" href="' . htmlspecialchars($css) . '">' . "\n"
            . '<style>body.cms{height:auto;overflow:visible}</style></head>' . "\n"
            . '<body class="cms"><div id="shell-root"></div>' . "\n"
            . '<script>window.ss = window.ss || {}; window.ss.config = ' . $config . ';</script>' . "\n"
            . $tags . '</body></html>';
    }

    private function createApiUrl(): string
    {
        return rtrim(Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route()), '/') . '/api';
    }

    private function createClientConfig(): array
    {
        $token = SecurityToken::create();
        $routerBase = rtrim(Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route()), '/');
        return [
            'routerBase' => $routerBase,
            'apiUrl' => $routerBase . '/api',
            $token->getName() => $token->getValue(),
            'sections' => [],
        ];
    }

    private function createResourceUrl(string $resource): string
    {
        return ModuleResourceLoader::singleton()->resolveResource($resource)->getURL();
    }
}
