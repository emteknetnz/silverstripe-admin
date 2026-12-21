<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\SudoModeTest\SudoFreeRecord;
use SilverStripe\Admin\Tests\Api\SudoModeTest\SudoRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Member;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use stdClass;

class SudoModeTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        SudoRecord::class,
        SudoFreeRecord::class,
    ];

    private const PASSWORD = 'Sudo-Pass-2026!x';

    private const ROUTE = 'admin/api/framework/sudo-mode';

    /**
     * @var SudoRecord[]
     */
    private array $records = [];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => SudoRecord::class, 'module' => 'sudo-test', 'name' => 'records'],
            ['class' => SudoFreeRecord::class, 'module' => 'sudo-test', 'name' => 'free-records'],
        ]);
        foreach (['One', 'Two'] as $title) {
            $record = SudoRecord::create(['Title' => $title]);
            $record->write();
            $this->records[$title] = $record;
        }
    }

    private function send(
        string $method,
        string $url,
        array|object|null $body = null,
        string $schema = 'record',
        array $headers = []
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function actAsAdministratorWithPassword(): void
    {
        $this->actAs('administrator');
        $member = Member::get()->find('Email', 'jig-admin@example.com');
        $member->Password = SudoModeTest::PASSWORD;
        $member->write();
    }

    private function activateSudoMode(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
    }

    private function assertSudoModeIs(bool $active): void
    {
        $response = $this->send('GET', SudoModeTest::ROUTE, null, 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => $active], $this->decode($response));
    }

    private function storedTitle(SudoRecord $record): ?string
    {
        return SudoRecord::get()->byID($record->ID)?->Title;
    }

    public function testGetReportsWhetherSudoModeIsActive(): void
    {
        $this->actAs('editor');
        $response = $this->send('GET', SudoModeTest::ROUTE, null, 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => false], $this->decode($response));
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->activateSudoMode();
        $this->assertSudoModeIs(true);
    }

    public function testPostWithTheRightPasswordAnswers204AndTurnsSudoModeOn(): void
    {
        $this->actAsAdministratorWithPassword();
        $response = $this->send('POST', SudoModeTest::ROUTE, ['password' => SudoModeTest::PASSWORD], 'sudo-mode');
        $this->assertStatus(204, $response);
        $this->assertSame('', (string) $response->getBody());
        $this->assertSudoModeIs(true);
        $patch = $this->send('PATCH', "admin/api/sudo-test/records/{$this->records['One']->ID}", ['Title' => 'Changed']);
        $this->assertStatus(200, $patch);
        $this->assertSame('Changed', $this->storedTitle($this->records['One']));
    }

    public static function provideWrongPasswordLeavesSudoModeOff(): array
    {
        return [
            'wrong' => ['body' => ['password' => 'Not-The-Pass-1!']],
            'empty' => ['body' => ['password' => '']],
            'missing' => ['body' => new stdClass()],
            'number' => ['body' => ['password' => 123]],
            'null' => ['body' => ['password' => null]],
        ];
    }

    #[DataProvider('provideWrongPasswordLeavesSudoModeOff')]
    public function testWrongPasswordLeavesSudoModeOff(array|object $body): void
    {
        $this->actAsAdministratorWithPassword();
        $response = $this->send('POST', SudoModeTest::ROUTE, $body, 'sudo-mode');
        $this->assertSingleError(422, 'validation_failed', $response, 'password');
        $this->assertSudoModeIs(false);
    }

    public function testSudoModeRoutesKeepTheLoginAndCsrfRules(): void
    {
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'unauthenticated', $this->send('GET', SudoModeTest::ROUTE, null, 'sudo-mode'));
        $post = $this->send('POST', SudoModeTest::ROUTE, ['password' => 'x'], 'sudo-mode');
        $this->assertSingleError(401, 'unauthenticated', $post);
        $this->actAsAdministratorWithPassword();
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $noToken = $this->apiRequest('POST', SudoModeTest::ROUTE, 'sudo-mode', ['password' => SudoModeTest::PASSWORD]);
        $this->assertSingleError(403, 'invalid_csrf_token', $noToken);
        $this->assertSudoModeIs(false);
    }

    public static function provideOtherSudoModeRouteIsNotFound(): array
    {
        return [
            'patch' => ['method' => 'PATCH', 'url' => SudoModeTest::ROUTE, 'body' => ['password' => 'x']],
            'delete' => ['method' => 'DELETE', 'url' => SudoModeTest::ROUTE, 'body' => null],
            'get with extra segment' => ['method' => 'GET', 'url' => SudoModeTest::ROUTE . '/extra', 'body' => null],
            'post with extra segment' => [
                'method' => 'POST',
                'url' => SudoModeTest::ROUTE . '/extra',
                'body' => ['password' => 'x'],
            ],
        ];
    }

    #[DataProvider('provideOtherSudoModeRouteIsNotFound')]
    public function testOtherSudoModeRouteIsNotFound(string $method, string $url, ?array $body): void
    {
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send($method, $url, $body));
    }

    public static function provideWriteNeedsSudoMode(): array
    {
        return [
            'patch' => ['method' => 'PATCH', 'target' => 'One', 'body' => ['Title' => 'No']],
            'post' => ['method' => 'POST', 'target' => '', 'body' => ['Title' => 'No']],
            'delete' => ['method' => 'DELETE', 'target' => 'One', 'body' => null],
        ];
    }

    #[DataProvider('provideWriteNeedsSudoMode')]
    public function testWriteNeedsSudoMode(string $method, string $target, ?array $body): void
    {
        $this->actAs('administrator');
        $one = $this->records['One'];
        $url = 'admin/api/sudo-test/records' . ($target === '' ? '' : '/' . $this->records[$target]->ID);
        $this->assertSingleError(403, 'sudo_required', $this->send($method, $url, $body));
        $this->assertSame('One', $this->storedTitle($one));
        $this->assertSame(2, SudoRecord::get()->count());
        $this->assertStatus(200, $this->send('GET', "admin/api/sudo-test/records/$one->ID"));
    }

    public function testWritesPassWithSudoModeOn(): void
    {
        $this->actAs('administrator');
        $this->activateSudoMode();
        $patch = $this->send('PATCH', "admin/api/sudo-test/records/{$this->records['One']->ID}", ['Title' => 'Changed']);
        $this->assertStatus(200, $patch);
        $this->assertSame('Changed', $this->decode($patch)['Title']);
        $post = $this->send('POST', 'admin/api/sudo-test/records', ['Title' => 'Three']);
        $this->assertStatus(201, $post);
        $this->assertNotNull($post->getHeader('Location'));
        $this->assertStatus(204, $this->send('DELETE', "admin/api/sudo-test/records/{$this->records['Two']->ID}"));
        $this->assertSame(2, SudoRecord::get()->count());
        $this->assertNull($this->storedTitle($this->records['Two']));
    }

    public function testModelWithoutRequireSudoModeWritesWithSudoModeOff(): void
    {
        $free = SudoFreeRecord::create(['Title' => 'Free']);
        $free->write();
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/sudo-test/free-records/$free->ID", ['Title' => 'Changed']);
        $this->assertStatus(200, $response);
        $this->assertSame('Changed', SudoFreeRecord::get()->byID($free->ID)->Title);
    }

    public function testAccessChecksRunBeforeTheSudoCheck(): void
    {
        $url = "admin/api/sudo-test/records/{$this->records['One']->ID}";
        $this->actAs('viewer');
        $this->assertSingleError(403, 'forbidden', $this->send('PATCH', $url, ['Title' => 'No']));
        $this->assertSingleError(403, 'forbidden', $this->send('DELETE', $url));
        $this->assertSingleError(403, 'forbidden', $this->send('POST', 'admin/api/sudo-test/records', ['Title' => 'No']));
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('PATCH', 'admin/api/sudo-test/records/999999', ['Title' => 'No']));
        $this->actAs('no-permissions');
        $this->assertSingleError(404, 'not_found', $this->send('PATCH', $url, ['Title' => 'No']));
    }

    public static function provideSudoCheckRunsBeforeTheBody(): array
    {
        return [
            'wrong content type' => [
                'method' => 'PATCH',
                'target' => 'One',
                'body' => ['Title' => 'No'],
                'headers' => ['Content-Type' => 'text/plain'],
            ],
            'json list' => ['method' => 'PATCH', 'target' => 'One', 'body' => [1, 2], 'headers' => []],
            'unknown key on patch' => ['method' => 'PATCH', 'target' => 'One', 'body' => ['Nope' => 'x'], 'headers' => []],
            'unknown key on post' => ['method' => 'POST', 'target' => '', 'body' => ['Nope' => 'x'], 'headers' => []],
        ];
    }

    #[DataProvider('provideSudoCheckRunsBeforeTheBody')]
    public function testSudoCheckRunsBeforeTheBody(string $method, string $target, array $body, array $headers): void
    {
        $this->actAs('administrator');
        $url = 'admin/api/sudo-test/records' . ($target === '' ? '' : '/' . $this->records[$target]->ID);
        $this->assertSingleError(403, 'sudo_required', $this->send($method, $url, $body, 'record', $headers));
        $this->assertSame('One', $this->storedTitle($this->records['One']));
        $this->assertSame(2, SudoRecord::get()->count());
    }
}
