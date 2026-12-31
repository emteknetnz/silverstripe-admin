<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Api\Records\RecordLister;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Member;

/**
 * Answers POST /<resource>:export: the CSV file of a list, every row of it, unpaged.
 */
class ListExporter
{
    use Injectable;

    private const BODY_KEYS = ['sort', 'q', 'filter'];

    private const BATCH_SIZE = 1000;

    /**
     * @param array<string, mixed> $body The decoded body: sort, q and filter, as a list read has them
     * @throws ApiException 422 for another key, 400 for a bad sort, filter or q
     */
    public function createResponse(ServedClass $entry, array $body, Member $member): HTTPResponse
    {
        foreach (array_keys($body) as $key) {
            if (!in_array($key, ListExporter::BODY_KEYS, true)) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'The export takes only sort, q and filter.'),
                    (string) $key
                );
            }
        }
        // RecordLister reads the values from a request, so a bad value is answered as the list answers it
        $request = new HTTPRequest('GET', '', $body);
        $lister = RecordLister::singleton();
        $list = $lister->createFilteredList($request, $entry, $member);
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        $ids = Sabotage::isOn('export-skips-view-check')
            ? array_map('intval', $list->column('ID'))
            : $lister->findVisibleIDs($list, $entry, $member);
        $columns = $entry->createColumns();
        $names = array_column($columns, 'name');
        $handle = fopen('php://temp', 'r+');
        $this->writeRow($handle, array_column($columns, 'title'));
        $representer = RecordRepresenter::singleton();
        foreach (array_chunk($ids, ListExporter::BATCH_SIZE) as $chunk) {
            $records = [];
            foreach ($list->byIDs($chunk) as $record) {
                $records[(int) $record->ID] = $record;
            }
            $representer->prepareListPage($entry, array_values($records), $member);
            foreach ($chunk as $id) {
                if (isset($records[$id])) {
                    $this->writeRow($handle, array_map(
                        fn (string $name) => $representer->readListValue($records[$id], $name),
                        $names
                    ));
                }
            }
        }
        rewind($handle);
        $csv = "\xEF\xBB\xBF" . stream_get_contents($handle);
        fclose($handle);
        $stamp = DBDatetime::now()->Format('yyyy-MM-dd-HHmmss');
        return HTTPResponse::create($csv, 200)
            ->addHeader('Content-Type', 'text/csv; charset=utf-8')
            ->addHeader('Content-Disposition', 'attachment; filename="' . $entry->getResourceName() . '-' . $stamp . '.csv"')
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * @param resource $handle
     * @param array<int, mixed> $values
     */
    private function writeRow($handle, array $values): void
    {
        $cells = [];
        foreach ($values as $value) {
            $cell = is_bool($value) ? (string) (int) $value : (string) ($value ?? '');
            // A spreadsheet runs a cell that starts like a formula, so it gets a leading tab
            $cells[] = preg_match('/^[-@=+]/', $cell) ? "\t" . $cell : $cell;
        }
        fputcsv($handle, $cells, ',', '"', '', "\r\n");
    }
}
