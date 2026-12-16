<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Member;

/**
 * A bearer token of a member. The database holds the hash of the secret only.
 *
 * @property string $Name
 * @property string $SecretHash
 * @property string $Expires
 * @property int $MemberID
 * @method Member Member()
 */
class ApiToken extends DataObject
{
    private const TOKEN_PATTERN = '/^(\d+)\.([0-9a-f]{64})$/';

    private static string $table_name = 'ApiToken';

    private static array $db = [
        'Name' => 'Varchar(100)',
        'SecretHash' => 'Varchar(64)',
        'Expires' => 'Datetime',
    ];

    private static array $has_one = [
        'Member' => Member::class,
    ];

    /**
     * Makes and stores a token.
     *
     * @return array{0: ApiToken, 1: string} The row and the token string, which is shown once
     */
    public static function createForMember(Member $member, string $name, int $lifetime): array
    {
        $secret = bin2hex(random_bytes(32));
        $row = ApiToken::create([
            'MemberID' => $member->ID,
            'Name' => $name,
            'SecretHash' => hash('sha256', $secret),
            'Expires' => date('Y-m-d H:i:s', DBDatetime::now()->getTimestamp() + $lifetime),
        ]);
        $row->write();
        return [$row, "{$row->ID}.$secret"];
    }

    /**
     * @return Member|null The owner of a valid token, null for any token that cannot be used
     */
    public static function findOwner(string $token): ?Member
    {
        if (!preg_match(ApiToken::TOKEN_PATTERN, $token, $parts)) {
            return null;
        }
        $row = ApiToken::get()->byID($parts[1]);
        if (!$row || !hash_equals($row->SecretHash, hash('sha256', $parts[2]))) {
            return null;
        }
        if ($row->dbObject('Expires')->getTimestamp() <= DBDatetime::now()->getTimestamp()) {
            return null;
        }
        $member = $row->Member();
        return $member->exists() && $member->validateCanLogin()->isValid() ? $member : null;
    }
}
