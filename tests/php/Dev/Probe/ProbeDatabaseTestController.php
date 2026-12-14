<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DB;

class ProbeDatabaseTestController extends Controller implements TestOnly
{
    private static array $allowed_actions = ['twoselects', 'transaction'];

    public function twoselects(HTTPRequest $request): HTTPResponse
    {
        $first = DB::query('SELECT 1 AS probe_first')->value();
        $second = DB::prepared_query('SELECT ? AS probe_second', [2])->value();
        return HTTPResponse::create($first . ',' . $second, 200);
    }

    public function transaction(HTTPRequest $request): HTTPResponse
    {
        DB::get_conn()->transactionStart();
        $third = DB::query('SELECT 3 AS probe_third')->value();
        DB::get_conn()->transactionRollback();
        return HTTPResponse::create((string) $third, 200);
    }
}
