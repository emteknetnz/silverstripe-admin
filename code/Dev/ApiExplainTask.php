<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Dev;

use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Records\ApiKeyMapper;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\Session;
use SilverStripe\Dev\BuildTask;
use SilverStripe\PolyExecution\PolyOutput;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;

/**
 * Prints how the API serves a URL for a user, with no HTTP request. Dev only.
 */
class ApiExplainTask extends BuildTask
{
    protected static string $commandName = 'api-explain';

    protected string $title = 'Explain an API URL';

    protected static string $description = 'Prints which class, permission source and stage serve an API URL for a user';

    public static function canRunInCli(): bool
    {
        return Director::isDev();
    }

    public static function canRunInBrowser(): bool
    {
        return false;
    }

    public function getOptions(): array
    {
        return [
            new InputOption('url', null, InputOption::VALUE_REQUIRED, 'The API URL, such as /admin/api/framework/members/1'),
            new InputOption('user', null, InputOption::VALUE_REQUIRED, 'The email of the member'),
        ];
    }

    protected function execute(InputInterface $input, PolyOutput $output): int
    {
        if (!Director::isDev()) {
            $output->writeln('error: dev_only');
            return Command::FAILURE;
        }
        $previousUser = Security::getCurrentUser();
        $previousStage = Versioned::get_reading_mode();
        try {
            $this->explain((string) $input->getOption('url'), (string) $input->getOption('user'), $output);
            return Command::SUCCESS;
        } catch (ApiException $e) {
            $output->writeln('error: ' . json_decode((string) $e->getResponse()->getBody(), true)['errors'][0]['code']);
            return Command::FAILURE;
        } finally {
            Security::setCurrentUser($previousUser);
            Versioned::set_reading_mode($previousStage);
        }
    }

    private function explain(string $url, string $email, PolyOutput $output): void
    {
        $member = Member::get()->filter('Email', $email)->first();
        Security::setCurrentUser($member);
        $path = trim((string) parse_url($url, PHP_URL_PATH), '/');
        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);
        $prefix = trim(Controller::join_links(AdminRootController::admin_url(), 'api'), '/') . '/';
        $segments = str_starts_with($path . '/', $prefix) ? explode('/', substr($path, strlen($prefix))) : [];
        if (count($segments) < 2 || count($segments) > 3) {
            throw new ApiException(404, 'not_found', 'The address does not exist.');
        }
        $request = new HTTPRequest('GET', $path, $query);
        $request->setSession(new Session([]));
        $controller = ApiController::create();
        $controller->setRequest($request);
        // The form of the record is built for a controller that has a request, as in a request
        $controller->pushCurrent();
        try {
            $this->printExplanation($request, $segments, $output);
        } finally {
            $controller->popCurrent();
        }
    }

    /**
     * @param string[] $segments
     */
    private function printExplanation(HTTPRequest $request, array $segments, PolyOutput $output): void
    {
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            $segments[0],
            $segments[1],
            $segments[2] ?? ''
        );
        $entry = $context->getEntry();
        $writable = $context->getRecord()->getApiWritableFields($context->getMember(), $context->getVariant());
        $owner = $entry->getOwnerRelation();
        $output->writeln([
            'class: ' . $context->getRecord()::class,
            'resource: ' . $entry->getAddress(),
            'singleton: ' . ($entry->isSingleton() ? 'yes' : 'no'),
            'permission source: ' . ($owner === '' ? 'self' : 'owner ' . $owner),
            'section code: ' . (implode(', ', $entry->getPermissionCodes()) ?: 'none'),
            'stage: ' . ($context->isLive() ? Versioned::LIVE : Versioned::DRAFT),
            'writable: ' . ($writable ? implode(', ', $writable) : 'none'),
        ]);
        $form = ServedFormFactory::singleton()->createForm($context, Controller::curr());
        $map = ApiKeyMapper::singleton()->map($form);
        $registry = ComponentRegistry::create();
        foreach ($writable as $key) {
            $field = ApiKeyMapper::singleton()->findField($form, $map, $key);
            $file = $field ? $registry->resolveField($field, $context->getRecord()) : null;
            $output->writeln("component: $key " . ($file ?? 'none'));
        }
    }
}
