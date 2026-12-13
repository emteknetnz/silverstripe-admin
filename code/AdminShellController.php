<?php

namespace SilverStripe\Admin;

use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Manifest\ModuleResourceLoader;
use SilverStripe\Security\SecurityToken;
use stdClass;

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

    public function index(): string
    {
        $builder = ImportMapBuilder::create();
        $importMap = $this->encodeJson($builder->build());
        $boot = $this->encodeJson(['apiUrl' => $this->createApiUrl(), 'routerBase' => $this->createRouterBase(), 'registry' => new stdClass()]);
        $config = $this->encodeJson($this->createClientConfig());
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
            . '<script>window.ss = window.ss || {}; window.ss.config = ' . $config . ';</script>' . "\n"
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

    private function createClientConfig(): array
    {
        $token = SecurityToken::create();
        return [
            'routerBase' => $this->createRouterBase(),
            'apiUrl' => $this->createApiUrl(),
            $token->getName() => $token->getValue(),
            'sections' => [],
        ];
    }

    private function createResourceUrl(string $resource): string
    {
        return ModuleResourceLoader::singleton()->resolveResource($resource)->getURL();
    }
}
