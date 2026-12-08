<?php

namespace SilverStripe\Admin\Api;

use League\Csv\Exception as CsvException;
use League\Csv\Reader;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Member;
use Throwable;

/**
 * Reads CSV text and writes each row through the record's own form, as POST /<resource> or PATCH /<resource>/<ID> would.
 * The data holds module, resource, csv and dryRun.
 */
class ImportWork implements JobWork
{
    use Injectable;

    /**
     * @return array The body of an import: dryRun, total, created, updated and errors
     */
    public function run(array $data, Member $member): array
    {
        return Member::actAs($member, fn () => $this->import($data, $this->parse($data, $member), $member));
    }

    /**
     * @return array[] The data rows, each by header key. Runs as the member.
     * @throws ApiErrors 422 for a header key that a new record does not offer as writable, with row 0
     * @throws ApiException 422 for CSV that cannot be read
     */
    public function parse(array $data, Member $member): array
    {
        $csv = preg_replace('/^\xEF\xBB\xBF/', '', (string) $data['csv']);
        if (trim($csv) === '') {
            throw new ApiException(422, 'validation_failed', 'The CSV has no header row.', 'csv');
        }
        try {
            $reader = Reader::fromString($csv);
            $reader->setHeaderOffset(0);
            $reader->skipEmptyRecords();
            $header = $reader->getHeader();
            $rows = array_map(
                fn (array $row) => array_map(fn ($value) => (string) $value, $row),
                iterator_to_array($reader->getRecords(), false)
            );
        } catch (CsvException $e) {
            throw new ApiException(422, 'validation_failed', $e->getMessage(), 'csv');
        }
        $this->assertHeader($header, $data, $member);
        return $rows;
    }

    /**
     * @param array[] $rows From parse()
     * @return array The answer body. A real run with a row error is rolled back whole, and the errors are in the body.
     */
    public function import(array $data, array $rows, Member $member): array
    {
        $request = new HTTPRequest('POST', '/');
        $controller = ApiController::create();
        $isDryRun = (bool) ($data['dryRun'] ?? false);
        $result = ['dryRun' => $isDryRun, 'total' => count($rows), 'created' => 0, 'updated' => 0, 'errors' => []];
        $conn = DB::get_conn();
        $conn->transactionStart();
        try {
            foreach ($rows as $index => $row) {
                try {
                    $result[$this->writeRow($row, $data, $request, $controller)]++;
                } catch (HTTPResponse_Exception $e) {
                    $errors = json_decode($e->getResponse()->getBody(), true)['errors'] ?? [];
                    foreach ($errors as $error) {
                        $result['errors'][] = $error + ['row' => $index + 1];
                    }
                }
            }
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
        if ($isDryRun || $result['errors']) {
            $conn->transactionRollback();
        } else {
            $conn->transactionEnd();
        }
        return $result;
    }

    /**
     * @return string created or updated
     */
    private function writeRow(array $row, array $data, HTTPRequest $request, ApiController $controller): string
    {
        $id = trim($row['ID'] ?? '');
        unset($row['ID']);
        if ($id === '') {
            $context = RecordResolver::singleton()->resolveNew($request, $data['module'], $data['resource'], null);
        } else {
            $context = RecordResolver::singleton()->resolveRecord($request, $data['module'], $data['resource'], $id);
            if (!$context->canEdit()) {
                throw new ApiException(403, 'forbidden', 'You cannot edit this record.');
            }
        }
        $form = ServedFormFactory::singleton()->createForm($context, $controller);
        RecordWriter::singleton()->write($context, $form, $row);
        return $id === '' ? 'created' : 'updated';
    }

    /**
     * @param string[] $header
     */
    private function assertHeader(array $header, array $data, Member $member): void
    {
        $context = RecordResolver::singleton()->resolveNew(new HTTPRequest('POST', '/'), $data['module'], $data['resource'], null);
        $record = $context->getRecord();
        $writable = $record->getApiWritableFields($member, '', $context->getEntry());
        $errors = [];
        foreach ($header as $key) {
            if ($key !== 'ID' && !in_array($key, $writable, true)) {
                $errors[] = ['type' => 'error', 'code' => 'field_not_writable', 'value' => 'This field cannot be written.', 'field' => $key, 'row' => 0];
            }
        }
        if ($errors) {
            throw new ApiErrors(422, $errors);
        }
    }
}
