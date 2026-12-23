<?php

namespace SilverStripe\Admin\Dev\Probe;

use DateTimeImmutable;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Environment;
use SilverStripe\Security\Security;
use stdClass;
use Throwable;

/**
 * Dev-only probe log: one JSON line per event in jig/.state/probe/<name>.jsonl. Every method does nothing outside dev.
 */
class Probe
{
    use Configurable;

    /**
     * Maps the email of each jig member to its role.
     */
    private static array $role_emails = [];

    private const REQUEST_ID_PATTERN = '/^[A-Za-z0-9-]{8,64}$/';

    private const LOG_NAME_PATTERN = '/^[a-z0-9-]+$/';

    private const ROLES = ['administrator', 'editor', 'viewer', 'no-permissions', 'anonymous'];

    private const SKIPPED_PREFIXES = [
        'vendor/silverstripe/framework/',
        'vendor/silverstripe/versioned/src/ORM/',
        'vendor/symfony/',
        'vendor/monolog/',
        'vendor/phpunit/',
        'vendor/silverstripe/admin/code/Dev/Probe/',
    ];

    private static ?string $requestId = null;

    private static float $requestStart = 0.0;

    private static array $requestData = [];

    private static array $queries = [];

    private static array $notes = [];

    private static ?array $collected = null;

    private static ?string $headerRole = null;

    public static function beginRequest(HTTPRequest $request): string
    {
        if (!Director::isDev()) {
            return '';
        }
        $incoming = $request->getHeader('X-Request-Id');
        $id = is_string($incoming) && preg_match(Probe::REQUEST_ID_PATTERN, $incoming)
            ? $incoming
            : bin2hex(random_bytes(8));
        $path = '/' . ltrim($request->getURL(), '/');
        Probe::$requestId = $id;
        Probe::$requestStart = microtime(true);
        Probe::$queries = [];
        Probe::$notes = [];
        Probe::$requestData = [
            'method' => $request->httpMethod(),
            'url' => '/' . ltrim($request->getURL(true), '/'),
            'route' => Probe::routeTemplate($path),
        ];
        $role = $request->getHeader('X-Jig-Role');
        Probe::$headerRole = is_string($role) ? $role : null;
        return $id;
    }

    public static function endRequest(int $status): void
    {
        if (!Director::isDev() || Probe::$requestId === null) {
            return;
        }
        $data = Probe::$requestData;
        $role = Probe::currentRole();
        if ($role !== null) {
            $data['role'] = $role;
        }
        if (isset(Probe::$notes['route']) && is_string(Probe::$notes['route'])) {
            $data['route'] = Probe::$notes['route'];
        }
        $data['status'] = $status;
        $data['ms'] = round((microtime(true) - Probe::$requestStart) * 1000, 1);
        $data['peakMemory'] = memory_get_peak_usage(true);
        $data['queryCount'] = count(Probe::$queries);
        $data['queries'] = Probe::$queries;
        $data['notes'] = Probe::$notes ?: new stdClass();
        Probe::write('request', 'info', $data);
        Probe::$requestId = null;
        Probe::$requestData = [];
        Probe::$queries = [];
        Probe::$notes = [];
        Probe::$headerRole = null;
    }

    /**
     * Adds the optional `errorCodes` field to the request line.
     */
    public static function recordResponse(HTTPRequest $request, HTTPResponse $response): void
    {
        if (!Director::isDev() || Probe::$requestId === null) {
            return;
        }
        $status = $response->getStatusCode();
        $body = json_decode((string) $response->getBody(), true);
        if (!is_array($body) || !is_array($body['errors'] ?? null)) {
            return;
        }
        // A 200 batch answer has no status key; an answer of 400 or more is an error envelope.
        $isBatch = $status === 200 && !array_key_exists('status', $body);
        $isError = $status >= 400 && ($body['status'] ?? null) === 'error';
        if (!$isBatch && !$isError) {
            return;
        }
        $codes = [];
        foreach ($body['errors'] as $error) {
            if (is_array($error) && is_string($error['code'] ?? null)) {
                $codes[] = $error['code'];
            }
        }
        if ($codes) {
            Probe::$requestData['errorCodes'] = $codes;
        }
    }

    public static function requestId(): ?string
    {
        return Probe::$requestId;
    }

    public static function event(string $name, array $data = [], string $level = 'debug'): void
    {
        Probe::write('event', $level, ['name' => $name, 'data' => $data ?: new stdClass()]);
    }

    public static function setSummary(string $key, mixed $value): void
    {
        if (!Director::isDev() || Probe::$requestId === null) {
            return;
        }
        Probe::$notes[$key] = $value;
    }

    public static function addToSummary(string $key, mixed $value): void
    {
        if (!Director::isDev() || Probe::$requestId === null) {
            return;
        }
        $existing = Probe::$notes[$key] ?? [];
        $existing = is_array($existing) ? $existing : [$existing];
        $existing[] = $value;
        Probe::$notes[$key] = $existing;
    }

    public static function exception(Throwable $exception): void
    {
        Probe::write('exception', 'error', Probe::describeException($exception));
    }

    /**
     * @return array{class: string, message: string, frame: ?string}
     */
    public static function describeException(Throwable $exception): array
    {
        $trace = array_merge([['file' => $exception->getFile(), 'line' => $exception->getLine()]], $exception->getTrace());
        return [
            'class' => get_class($exception),
            'message' => $exception->getMessage(),
            'frame' => Probe::firstProjectFrame($trace),
        ];
    }

    public static function write(string $type, string $level, array $fields): void
    {
        if (!Director::isDev()) {
            return;
        }
        $line = array_merge(
            ['t' => Probe::timestamp(), 'rid' => Probe::$requestId, 'type' => $type, 'level' => $level],
            $fields
        );
        $json = json_encode(
            $line,
            JSON_PRESERVE_ZERO_FRACTION | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
        );
        if ($json === false) {
            return;
        }
        if (Probe::$collected !== null) {
            Probe::$collected[] = json_decode($json, true);
            $name = Environment::getEnv('SS_PROBE_LOG');
            if (!is_string($name) || $name === '') {
                return;
            }
        }
        $directory = BASE_PATH . '/jig/.state/probe';
        if (!is_dir($directory)) {
            @mkdir($directory, 0775, true);
        }
        @file_put_contents($directory . '/' . Probe::logName() . '.jsonl', $json . "\n", FILE_APPEND | LOCK_EX);
    }

    public static function query(string $sql, float $ms, string $caller): void
    {
        if (!Director::isDev() || Probe::$requestId === null) {
            return;
        }
        Probe::$queries[] = ['sql' => $sql, 'caller' => $caller, 'ms' => round($ms, 3)];
    }

    public static function startCollecting(): void
    {
        if (!Director::isDev()) {
            return;
        }
        Probe::$collected = [];
    }

    public static function collected(): array
    {
        return Probe::$collected ?? [];
    }

    public static function stopCollecting(): void
    {
        if (!Director::isDev()) {
            return;
        }
        Probe::$collected = null;
    }

    public static function firstProjectFrame(array $trace): ?string
    {
        $base = rtrim(str_replace('\\', '/', BASE_PATH), '/') . '/';
        foreach ($trace as $frame) {
            $file = $frame['file'] ?? null;
            if (!is_string($file)) {
                continue;
            }
            $file = str_replace('\\', '/', $file);
            $relative = str_starts_with($file, $base) ? substr($file, strlen($base)) : $file;
            foreach (Probe::SKIPPED_PREFIXES as $prefix) {
                if (str_starts_with($relative, $prefix)) {
                    continue 2;
                }
            }
            return $relative . ':' . ($frame['line'] ?? 0);
        }
        return null;
    }

    public static function logName(): string
    {
        $name = Environment::getEnv('SS_PROBE_LOG');
        return is_string($name) && preg_match(Probe::LOG_NAME_PATTERN, $name) ? $name : 'dev';
    }

    /**
     * The role the X-Jig-Role header names (one of ROLES), whatever member is logged in, else the current member's role from role_emails.
     * Reading the member must not add a query to the request line.
     */
    private static function currentRole(): ?string
    {
        if (Probe::$headerRole !== null && in_array(Probe::$headerRole, Probe::ROLES, true)) {
            return Probe::$headerRole;
        }
        $queries = Probe::$queries;
        $member = Security::getCurrentUser();
        Probe::$queries = $queries;
        if ($member === null) {
            return null;
        }
        $role = Probe::config()->get('role_emails')[$member->Email] ?? null;
        return is_string($role) && in_array($role, Probe::ROLES, true) ? $role : null;
    }

    private static function routeTemplate(string $path): string
    {
        $segments = array_map(
            static fn (string $segment): string => ctype_digit($segment) ? '{id}' : $segment,
            explode('/', $path)
        );
        return implode('/', $segments);
    }

    private static function timestamp(): string
    {
        $time = DateTimeImmutable::createFromFormat('U.u', sprintf('%.6F', microtime(true)));
        return $time->format('Y-m-d\TH:i:s.v\Z');
    }
}
