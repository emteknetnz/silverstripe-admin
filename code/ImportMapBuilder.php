<?php

namespace SilverStripe\Admin;

use LogicException;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Manifest\ModuleResourceLoader;

/**
 * Builds the import map of the shell page from the core specifiers and UserInterface.modules.
 */
class ImportMapBuilder
{
    use Injectable;

    private const ADMIN_SPECIFIER = '@silverstripe/admin';

    private const CORE_IMPORTS = [
        'react' => 'silverstripe/admin:client/dist/esm/vendor/react.js',
        'react-dom' => 'silverstripe/admin:client/dist/esm/vendor/react-dom.js',
        'react-dom/client' => 'silverstripe/admin:client/dist/esm/vendor/react-dom-client.js',
        'react/jsx-runtime' => 'silverstripe/admin:client/dist/esm/vendor/jsx-runtime.js',
        'prop-types' => 'silverstripe/admin:client/dist/esm/vendor/prop-types.js',
        'react-router-dom' => 'silverstripe/admin:client/dist/esm/vendor/react-router-dom.js',
        ImportMapBuilder::ADMIN_SPECIFIER => 'silverstripe/admin:client/dist/esm/library.js',
    ];

    /**
     * @return array{imports: array<string, string>}
     */
    public function build(): array
    {
        $imports = [];
        foreach (ImportMapBuilder::CORE_IMPORTS as $specifier => $resource) {
            $imports[$specifier] = $this->urlFor($resource, true);
        }
        $owners = [];
        foreach (UserInterface::config()->get('modules') as $module => $entry) {
            foreach ($entry['imports'] ?? [] as $specifier => $resource) {
                if (isset(ImportMapBuilder::CORE_IMPORTS[$specifier])) {
                    throw new LogicException("Module $module redefines the core import map specifier $specifier");
                }
                if (isset($owners[$specifier])) {
                    throw new LogicException(
                        "Modules {$owners[$specifier]} and $module both add the import map specifier $specifier"
                    );
                }
                $owners[$specifier] = $module;
                $imports[$specifier] = $this->urlFor($resource);
            }
        }
        return ['imports' => $imports];
    }

    /**
     * Returns the resource URL with a content hash in place of the modification time. A directory resource
     * (ending in a slash) gets a trailing slash and no query string.
     */
    public function urlFor(string $resource, bool $isCore = false): string
    {
        $isDirectory = str_ends_with($resource, '/');
        $isModuleResource = str_contains($resource, ':');
        $moduleResource = $isModuleResource ? ModuleResourceLoader::singleton()->resolveResource($resource) : null;
        $path = $moduleResource?->getPath() ?? Controller::join_links(Director::baseFolder(), $resource);
        // Checked before getURL(), which raises a notice for a missing file
        if (!$isDirectory && !is_file($path)) {
            $hint = $isCore ? '. Run yarn build to create it' : '';
            throw new LogicException("The module file $resource does not exist$hint");
        }
        // A project path such as app/client/dist/lib/ has no module resource syntax
        $url = $moduleResource
            ? strtok($moduleResource->getURL(), '?')
            : Controller::join_links(Director::baseURL(), '_resources', $resource);
        return $isDirectory ? rtrim($url, '/') . '/' : $url . '?h=' . substr(md5_file($path), 0, 12);
    }

    /**
     * Returns the URL of the @silverstripe/admin library
     */
    public function getAdminUrl(): string
    {
        return $this->urlFor(ImportMapBuilder::CORE_IMPORTS[ImportMapBuilder::ADMIN_SPECIFIER], true);
    }
}
