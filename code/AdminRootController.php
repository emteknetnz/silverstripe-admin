<?php

namespace SilverStripe\Admin;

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
 * Controller at /admin. It sends the API to ApiController, redirects CMS 6 edit links to their new URLs, and
 * gives every other URL the shell page.
 */
class AdminRootController extends Controller implements TemplateGlobalProvider
{
    /**
     * Fallback admin URL in case this cannot be inferred from Director.rules
     */
    private static string $url_base = 'admin';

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

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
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
