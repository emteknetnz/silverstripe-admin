<?php

namespace SilverStripe\Admin;

use LogicException;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\Deprecation;
use SilverStripe\View\SSViewer;
use SilverStripe\View\TemplateGlobalProvider;

/**
 * Controller in charge of managing AdminController routing.
 *
 * Adds AdminController classes to the Director routing rules and redirects to an
 * appropriate controller if a user navigates directly to /admin
 */
class AdminRootController extends Controller implements TemplateGlobalProvider
{
    /**
     * Fallback admin URL in case this cannot be inferred from Director.rules
     */
    private static string $url_base = 'admin';

    /**
     * The LeftAndMain child that will be used as the initial panel to display if none is selected (i.e. if you
     * visit /admin)
     */
    private static string $default_panel = SecurityAdmin::class;

    /**
     * Holds an array of url_pattern => controller k/v pairs, the same as Director::rules. However this is built
     * dynamically from introspecting on all the classes that derive from AdminController.
     *
     * Don't access this directly - always access via the rules() accessor, which will build this array
     * the first time it's accessed
     *
     * @internal
     */
    private static ?array $adminRules = null;

    /**
     * Set by withLegacyRouting() while the jig's golden capture drives the old section controllers
     */
    private static bool $legacyRouting = false;

    /**
     * Convenience function to return the admin route config.
     * Looks for the {@link Director::$rules} for the current admin Controller.
     */
    public static function get_admin_route(): string
    {
        $rules = Director::config()->get('rules');
        $adminRoute = array_search(__CLASS__, $rules ?? []);
        return $adminRoute ?: static::config()->get('url_base');
    }

    /**
     * Returns the root admin URL for the site with trailing slash
     */
    public static function admin_url(string $action = ''): string
    {
        $parts = [AdminRootController::get_admin_route(), $action];
        // If the base tag is disabled, we need to make the admin URL absolute to ensure it works correctly
        // As a major version change, we could drop this condition and always prefix with Director::baseURL()
        if (!Deprecation::withSuppressedNotice(fn() => SSViewer::config()->get('enable_base_tag'))) {
            array_unshift($parts, Director::baseURL());
        }
        return Controller::join_links(...$parts);
    }

    /**
     * Gets a list of url_pattern => controller k/v pairs for each LeftAndMain derived controller
     */
    public static function rules(): array
    {
        if (AdminRootController::$adminRules === null) {
            AdminRootController::$adminRules = [];

            // Map over the array calling add_rule_for_controller on each
            $classes = CMSMenu::get_cms_classes(AdminController::class, true, CMSMenu::URL_PRIORITY);
            array_map([__CLASS__, 'add_rule_for_controller'], $classes ?? []);
        }
        return AdminRootController::$adminRules;
    }

    /**
     * Add the appropriate k/v pair to AdminRootController::$rules for the given controller.
     */
    protected static function add_rule_for_controller(string $controllerClass): void
    {
        $config = Config::forClass($controllerClass);
        $urlSegment = $config->get('url_segment');
        $urlRule    = $config->get('url_rule');

        if ($urlSegment) {
            // Make director rule
            if ($urlRule[0] == '/') {
                $urlRule = substr($urlRule ?? '', 1);
            }
            $rule = $urlSegment . '//' . $urlRule;

            // ensure that the first call to add_rule_for_controller for a rule takes precedence
            if (!isset(AdminRootController::$adminRules[$rule])) {
                AdminRootController::$adminRules[$rule] = $controllerClass;
            }
        }
    }

    /**
     * Dev-only, in-process switch for the jig's golden capture: while the callback runs, requests are
     * dispatched to the old LeftAndMain section controllers instead of the shell page.
     * Delete it when the old controllers go.
     *
     * @throws LogicException when the environment type is not dev
     */
    public static function withLegacyRouting(callable $callback): mixed
    {
        if (!Director::isDev()) {
            throw new LogicException('Legacy routing only runs when the environment type is dev.');
        }
        AdminRootController::$legacyRouting = true;
        try {
            return $callback();
        } finally {
            AdminRootController::$legacyRouting = false;
        }
    }

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        if (AdminRootController::$legacyRouting) {
            return $this->handleLegacyRequest($request);
        }
        $redirectUrl = $this->findCmsSixRedirectUrl($request);
        if ($redirectUrl !== null) {
            return $this->redirect($redirectUrl, 302);
        }
        // The API has its own route. Every other URL under /admin, including bare /admin, gets the shell page
        if ($request->match('api', true) !== false) {
            return Injector::inst()->create(ApiController::class)->handleRequest($request);
        }
        return Injector::inst()->create(AdminShellController::class)->handleRequest($request);
    }

    /**
     * The new URL for a CMS 6 edit link, keeping only the IDs, or null when the request is not one
     */
    private function findCmsSixRedirectUrl(HTTPRequest $request): ?string
    {
        $path = trim($request->remaining(), '/');
        $target = null;
        if (preg_match('#^pages/(edit|settings|history)/show/(\d+)$#', $path, $matches)) {
            $target = "pages/$matches[1]/$matches[2]";
        } elseif ($path === 'pages/add') {
            $parentId = (string) $request->getVar('ParentID');
            $target = 'pages/add/' . (ctype_digit($parentId) ? $parentId : '0');
        } elseif (preg_match('#^([^/]+)/([^/]+)(?:/EditForm/field/\2/item/(\d+|new)(?:/edit)?)?$#', $path, $matches)) {
            $resource = $this->findServedResourceName($matches[1], $matches[2]);
            // A tab named like its resource is already the new URL
            if ($resource !== null && (isset($matches[3]) || $resource !== $matches[2])) {
                $target = "$matches[1]/$resource" . (isset($matches[3]) ? "/$matches[3]" : '/');
            }
        }
        return $target === null ? null : Controller::join_links(AdminRootController::admin_url(), $target);
    }

    /**
     * The name of the resource that serves the model tab of a served ModelAdmin section
     */
    private function findServedResourceName(string $section, string $modelTab): ?string
    {
        foreach (MenuBuilder::config()->get('served_model_admins') as $adminClass) {
            if (Config::forClass($adminClass)->get('url_segment') !== $section) {
                continue;
            }
            foreach (singleton($adminClass)->getManagedModels() as $key => $spec) {
                if (str_replace('\\', '-', (string) $key) === $modelTab) {
                    $entry = ResourceRegistry::singleton()->findForClass((string) $spec['dataClass']);
                    return $entry?->getResourceName();
                }
            }
        }
        return null;
    }

    private function handleLegacyRequest(HTTPRequest $request): HTTPResponse
    {
        // If this is the final portion of the request (i.e. the URL is just /admin), direct to the default panel
        if ($request->allParsed()) {
            $segment = Config::forClass($this->config()->get('default_panel'))
                ->get('url_segment');

            $this->redirect(Controller::join_links(AdminRootController::admin_url(), $segment, '/'));
            return $this->getResponse();
        }

        foreach (AdminRootController::rules() as $pattern => $controller) {
            if ($request->match($pattern, true) !== false) {
                /** @var LeftAndMain $controllerObj */
                $controllerObj = Injector::inst()->create($controller);
                return $controllerObj->handleRequest($request);
            }
        }

        // Fall back to methods defined on LeftAndMain
        return Injector::inst()->create(LeftAndMain::class)->handleRequest($request);
    }

    /**
     * Returns an array of strings of the method names of methods on the call that should be exposed
     * as global variables in the templates.
     */
    public static function get_template_global_variables(): array
    {
        return [
            'adminURL' => 'admin_url'
        ];
    }
}
