<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Security\Authenticator;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

/**
 * GET and POST /admin/api/framework/sudo-mode: asks whether sudo mode is active, and activates it with the
 * password of the current user.
 */
class SudoModeHandler implements ResourceHandler
{
    use Injectable;

    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse
    {
        $method = $request->httpMethod();
        if ($method === 'GET' && $rest === '') {
            $body = ['active' => Injector::inst()->get(SudoModeServiceInterface::class)->check($request->getSession())];
            return $controller->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
        }
        if ($method === 'POST' && $rest === '') {
            $this->activate($request, $controller);
            return $controller->jsonSuccess(204);
        }
        throw RecordResolver::singleton()->createNotFound();
    }

    private function activate(HTTPRequest $request, ApiController $controller): void
    {
        $password = $controller->parseJsonBody($request)['password'] ?? null;
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        if (!is_string($password) || $password === '' || !$this->isPasswordRight($member, $password)) {
            throw new ApiException(422, 'validation_failed', 'The password is missing or wrong.', 'password');
        }
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($request->getSession());
    }

    /**
     * Checks the password with every authenticator that can check one, as the CMS 6 sudo mode controller does.
     */
    public function isPasswordRight(Member $member, string $password): bool
    {
        $result = ValidationResult::create();
        foreach (Security::singleton()->getApplicableAuthenticators(Authenticator::CHECK_PASSWORD) as $authenticator) {
            $authenticator->checkPassword($member, $password, $result);
            if (!$result->isValid()) {
                return false;
            }
        }
        return $result->isValid();
    }
}
