<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\CandidateCheckTest\CheckFile;
use SilverStripe\Admin\Tests\Api\CandidateCheckTest\CheckLabel;
use SilverStripe\Admin\Tests\Api\CandidateCheckTest\CheckRecord;
use SilverStripe\Admin\Tests\Api\CandidateCheckTest\CheckTag;
use SilverStripe\Admin\Tests\Api\CandidateCheckTest\CheckTarget;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\SecurityToken;

class CandidateCheckTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        CheckRecord::class,
        CheckTarget::class,
        CheckTag::class,
        CheckLabel::class,
        CheckFile::class,
    ];

    private const ROWS = [
        CheckTarget::class => ['Alpha' => true, 'Beta' => true, 'Gamma' => false],
        CheckTag::class => ['Red' => true, 'Blue' => true, 'Grey' => false],
        CheckLabel::class => ['Small' => true, 'Large' => true, 'Old' => false, 'Older' => false],
        CheckFile::class => ['one.jpg' => true, 'two.jpg' => true, 'old.jpg' => false, 'older.jpg' => false],
    ];

    private const PREFIXES = [
        '@target:' => CheckTarget::class,
        '@tag:' => CheckTag::class,
        '@label:' => CheckLabel::class,
        '@file:' => CheckFile::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => CheckRecord::class,
                'module' => 'candidate-test',
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
        ]);
        foreach (CandidateCheckTest::ROWS as $class => $rows) {
            foreach ($rows as $title => $isActive) {
                $class::create(['Title' => $title, 'IsActive' => $isActive])->write();
            }
        }
        CheckRecord::$candidateCalls = 0;
        CheckRecord::$sourceCalls = [];
    }

    private function idOf(string $class, string $title): int
    {
        return (int) $class::get()->filter('Title', $title)->first()->ID;
    }

    private function resolveIDs(mixed $value): mixed
    {
        if (is_array($value)) {
            return array_map(fn ($item) => $this->resolveIDs($item), $value);
        }
        if (is_string($value)) {
            foreach (CandidateCheckTest::PREFIXES as $prefix => $class) {
                if (str_starts_with($value, $prefix)) {
                    return $this->idOf($class, substr($value, strlen($prefix)));
                }
            }
        }
        return $value;
    }

    private function createStandard(): CheckRecord
    {
        $record = CheckRecord::create([
            'Title' => 'Original',
            'OtherID' => $this->idOf(CheckTarget::class, 'Alpha'),
            'ImageID' => $this->idOf(CheckFile::class, 'one.jpg'),
            'PhotoID' => $this->idOf(CheckFile::class, 'old.jpg'),
        ]);
        $record->write();
        $record->Tags()->add($this->idOf(CheckTag::class, 'Red'));
        $record->Labels()->add($this->idOf(CheckLabel::class, 'Old'));
        return $record;
    }

    private function recordUrl(CheckRecord $record, string $query = ''): string
    {
        return "admin/api/candidate-test/records/{$record->ID}$query";
    }

    private function send(string $method, string $url, array $body): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, 'record', $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function fresh(CheckRecord $record): CheckRecord
    {
        return CheckRecord::get()->byID($record->ID);
    }

    private function relationIDs(DataObject $record, string $relation): array
    {
        $ids = array_map('intval', $record->$relation()->column('ID'));
        sort($ids);
        return $ids;
    }

    private function sortedIDs(string $class, string ...$titles): array
    {
        $ids = array_map(fn (string $title) => $this->idOf($class, $title), $titles);
        sort($ids);
        return $ids;
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field !== null) {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function assertNothingWritten(CheckRecord $record): void
    {
        $fresh = $this->fresh($record);
        $this->assertSame('Original', $fresh->Title);
        $this->assertSame($this->idOf(CheckTarget::class, 'Alpha'), (int) $fresh->OtherID);
        $this->assertSame($this->idOf(CheckFile::class, 'one.jpg'), (int) $fresh->ImageID);
        $this->assertSame($this->idOf(CheckFile::class, 'old.jpg'), (int) $fresh->PhotoID);
        $this->assertSame($this->sortedIDs(CheckTag::class, 'Red'), $this->relationIDs($fresh, 'Tags'));
        $this->assertSame($this->sortedIDs(CheckLabel::class, 'Old'), $this->relationIDs($fresh, 'Labels'));
        $this->assertSame(4, CheckLabel::get()->count());
    }

    public static function provideIdOutsideTheCandidatesIsNotAllowed(): array
    {
        return [
            'dropdown with an inactive target' => [
                'body' => ['OtherID' => '@target:Gamma'],
                'field' => 'OtherID',
            ],
            'dropdown with an ID of no record' => [
                'body' => ['OtherID' => 999999],
                'field' => 'OtherID',
            ],
            'listbox with an inactive tag' => [
                'body' => ['Tags' => ['@tag:Red', '@tag:Grey']],
                'field' => 'Tags',
            ],
            'sourced upload with an inactive file' => [
                'body' => ['PhotoID' => '@file:older.jpg'],
                'field' => 'PhotoID',
            ],
            'tag field with an inactive label' => [
                'body' => ['Labels' => ['@label:Small', '@label:Older']],
                'field' => 'Labels',
            ],
            'relation whose candidates come from the model' => [
                'body' => ['FeaturedID' => '@target:Alpha'],
                'field' => 'FeaturedID',
            ],
        ];
    }

    #[DataProvider('provideIdOutsideTheCandidatesIsNotAllowed')]
    public function testIdOutsideTheCandidatesIsNotAllowed(array $body, string $field): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $body = array_merge(['Title' => 'Changed'], $this->resolveIDs($body));
        $this->assertSingleError(422, 'value_not_allowed', $this->send('PATCH', $this->recordUrl($record), $body), $field);
        $this->assertNothingWritten($record);
    }

    public function testIdAmongTheCandidatesIsSaved(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), $this->resolveIDs([
            'OtherID' => '@target:Beta',
            'Tags' => ['@tag:Red', '@tag:Blue'],
            'PhotoID' => '@file:two.jpg',
            'Labels' => ['@label:Small', '@label:Large'],
            'FeaturedID' => '@target:Gamma',
        ]));
        $this->assertStatus(200, $response);
        $fresh = $this->fresh($record);
        $this->assertSame($this->idOf(CheckTarget::class, 'Beta'), (int) $fresh->OtherID);
        $this->assertSame($this->sortedIDs(CheckTag::class, 'Red', 'Blue'), $this->relationIDs($fresh, 'Tags'));
        $this->assertSame($this->idOf(CheckFile::class, 'two.jpg'), (int) $fresh->PhotoID);
        $this->assertSame($this->sortedIDs(CheckLabel::class, 'Small', 'Large'), $this->relationIDs($fresh, 'Labels'));
        $this->assertSame($this->idOf(CheckTarget::class, 'Gamma'), (int) $fresh->FeaturedID);
    }

    public function testFieldWithNoCandidateSourceRefusesEveryIDAndZeroOrNullClears(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $other = $this->send('PATCH', $this->recordUrl($record), ['ImageID' => $this->idOf(CheckFile::class, 'two.jpg')]);
        $this->assertSingleError(422, 'value_not_allowed', $other, 'ImageID');
        $held = $this->send('PATCH', $this->recordUrl($record), ['ImageID' => $this->idOf(CheckFile::class, 'one.jpg'), 'Title' => 'Kept']);
        $this->assertSingleError(422, 'value_not_allowed', $held, 'ImageID');
        $this->assertNothingWritten($record);
        foreach ([0, null] as $value) {
            $response = $this->send('PATCH', $this->recordUrl($record), ['ImageID' => $value]);
            $this->assertStatus(200, $response);
            $this->assertSame(0, $this->decode($response)['ImageID']);
            $this->assertSame(0, (int) $this->fresh($record)->ImageID);
        }
    }

    public function testIdTheRecordAlreadyHoldsStaysValid(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), $this->resolveIDs([
            'Title' => 'Kept',
            'PhotoID' => '@file:old.jpg',
            'Labels' => ['@label:Old', '@label:Small'],
        ]));
        $this->assertStatus(200, $response);
        $fresh = $this->fresh($record);
        $this->assertSame('Kept', $fresh->Title);
        $this->assertSame($this->idOf(CheckFile::class, 'old.jpg'), (int) $fresh->PhotoID);
        $this->assertSame($this->sortedIDs(CheckLabel::class, 'Old', 'Small'), $this->relationIDs($fresh, 'Labels'));
    }

    public static function provideValueThatIsNotARecordIDIsNotAllowed(): array
    {
        return [
            'text for a dropdown' => [
                'key' => 'OtherID',
                'value' => 'abc',
            ],
            'negative number for a dropdown' => [
                'key' => 'OtherID',
                'value' => -1,
            ],
            'fraction for a dropdown' => [
                'key' => 'OtherID',
                'value' => 1.5,
            ],
            'text in a listbox' => [
                'key' => 'Tags',
                'value' => ['abc'],
            ],
            'title for a tag field' => [
                'key' => 'Labels',
                'value' => ['New label'],
            ],
        ];
    }

    #[DataProvider('provideValueThatIsNotARecordIDIsNotAllowed')]
    public function testValueThatIsNotARecordIDIsNotAllowed(string $key, mixed $value): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $this->assertSingleError(422, 'value_not_allowed', $this->send('PATCH', $this->recordUrl($record), [$key => $value]), $key);
        $this->assertNothingWritten($record);
    }

    public function testCandidateCheckRunsBeforeValidation(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $body = ['Title' => 'Invalid', 'OtherID' => $this->idOf(CheckTarget::class, 'Gamma')];
        $this->assertSingleError(422, 'value_not_allowed', $this->send('PATCH', $this->recordUrl($record), $body), 'OtherID');
        $this->assertNothingWritten($record);
    }

    public static function provideKeyCheckWinsOverTheCandidateCheck(): array
    {
        return [
            'key that is not writable' => [
                'body' => ['Nope' => 'x', 'OtherID' => '@target:Gamma'],
                'code' => 'field_not_writable',
                'field' => 'Nope',
            ],
            'form name of a relation' => [
                'body' => ['Other' => '@target:Gamma'],
                'code' => 'field_not_writable',
                'field' => 'Other',
            ],
            'list for a single ID' => [
                'body' => ['OtherID' => ['@target:Gamma']],
                'code' => 'field_not_scalar',
                'field' => 'OtherID',
            ],
        ];
    }

    #[DataProvider('provideKeyCheckWinsOverTheCandidateCheck')]
    public function testKeyCheckWinsOverTheCandidateCheck(array $body, string $code, string $field): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $this->assertSingleError(422, $code, $this->send('PATCH', $this->recordUrl($record), $this->resolveIDs($body)), $field);
        $this->assertNothingWritten($record);
    }

    public function testSaveChecksTheFormOfTheVariantBeingSaved(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $url = $this->recordUrl($record, '?variant=settings');
        $refused = $this->send('PATCH', $url, ['SponsorID' => $this->idOf(CheckTarget::class, 'Gamma')]);
        $this->assertSingleError(422, 'value_not_allowed', $refused, 'SponsorID');
        $this->assertSame(0, (int) $this->fresh($record)->SponsorID);
        $this->assertStatus(200, $this->send('PATCH', $url, ['SponsorID' => $this->idOf(CheckTarget::class, 'Beta')]));
        $this->assertSame($this->idOf(CheckTarget::class, 'Beta'), (int) $this->fresh($record)->SponsorID);
    }

    public function testCreateWithAnIDOutsideTheCandidatesWritesNoRecord(): void
    {
        $this->actAs('editor');
        $url = 'admin/api/candidate-test/records';
        $refused = $this->send('POST', $url, ['Title' => 'New', 'OtherID' => $this->idOf(CheckTarget::class, 'Gamma')]);
        $this->assertSingleError(422, 'value_not_allowed', $refused, 'OtherID');
        $this->assertSame(0, CheckRecord::get()->count());
        $created = $this->send('POST', $url, ['Title' => 'New', 'OtherID' => $this->idOf(CheckTarget::class, 'Alpha')]);
        $this->assertStatus(201, $created);
        $this->assertSame($this->idOf(CheckTarget::class, 'Alpha'), $this->decode($created)['OtherID']);
    }

    public function testSaveThatSendsNoRelationKeyDoesNotReadTheCandidates(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $this->assertStatus(200, $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Plain']));
        $this->assertSame(0, CheckRecord::$candidateCalls);
    }

    public static function provideSaveAsksTheFieldSourceForOnlyTheNewIDs(): array
    {
        return [
            'new file' => [
                'body' => ['PhotoID' => '@file:two.jpg'],
                'ids' => ['@file:two.jpg'],
            ],
            'held file' => [
                'body' => ['PhotoID' => '@file:old.jpg'],
                'ids' => [],
            ],
            'held and new label' => [
                'body' => ['Labels' => ['@label:Old', '@label:Small']],
                'ids' => ['@label:Small'],
            ],
        ];
    }

    #[DataProvider('provideSaveAsksTheFieldSourceForOnlyTheNewIDs')]
    public function testSaveAsksTheFieldSourceForOnlyTheNewIDs(array $body, array $ids): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        CheckRecord::$sourceCalls = [];
        $this->assertStatus(200, $this->send('PATCH', $this->recordUrl($record), $this->resolveIDs($body)));
        $this->assertNotEmpty(CheckRecord::$sourceCalls);
        $this->assertNotContains(null, CheckRecord::$sourceCalls);
        $this->assertSame($this->resolveIDs($ids), array_map('intval', array_merge([], ...CheckRecord::$sourceCalls)));
    }
}
