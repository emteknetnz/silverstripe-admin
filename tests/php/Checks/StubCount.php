<?php

namespace SilverStripe\Admin\Tests\Checks;

use LogicException;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;

/**
 * The forms that the stub count reads, and what counts as a stub in them
 */
class StubCount
{
    private const SAMPLES_FILE = __DIR__ . '/../../../../../../jig/route-samples.json';

    /**
     * The names of the fields that no component renders, each once. A hidden field renders nothing by design.
     *
     * @return string[]
     */
    public static function findStubs(array $fields): array
    {
        $unsupported = ComponentRegistry::singleton()->resolveClass(UnsupportedField::class);
        $stubs = [];
        foreach (StubCount::findLeaves($fields) as $field) {
            if ($field['schemaType'] === 'Hidden') {
                continue;
            }
            if (!array_key_exists('componentFile', $field) || $field['componentFile'] === $unsupported) {
                $stubs[] = $field['name'];
            }
        }
        return array_values(array_unique($stubs));
    }

    /**
     * The fields that are not containers
     */
    public static function findLeaves(array $fields): array
    {
        $leaves = [];
        foreach ($fields as $field) {
            if (empty($field['children'])) {
                $leaves[] = $field;
                continue;
            }
            array_push($leaves, ...StubCount::findLeaves($field['children']));
        }
        return $leaves;
    }

    /**
     * Writes the sample records, then returns the URL of every form of each served class, by resource address
     *
     * @return array<string, string[]>
     */
    public static function createFormUrls(): array
    {
        $ids = StubCount::writeSampleRecords();
        $urls = [];
        foreach (ResourceRegistry::singleton()->getServedClasses() as $address => $entry) {
            if ($entry->isSingleton()) {
                $bases = ["/admin/api/$address/schema"];
            } else {
                $recordIds = $ids[$address] ?? throw new LogicException("Served resource $address has no sample record");
                $bases = array_map(fn (string $id) => "/admin/api/$address/$id/schema", $recordIds);
            }
            foreach ($bases as $base) {
                $urls[$address][] = $base;
                foreach (array_keys($entry->getVariants()) as $variant) {
                    $urls[$address][] = "$base?variant=$variant";
                }
            }
        }
        return $urls;
    }

    /**
     * @return array<string, string[]> The IDs of the sample records, by resource address
     */
    private static function writeSampleRecords(): array
    {
        $samples = json_decode(file_get_contents(StubCount::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $ids = [];
        foreach (ApiRoutes::createSampleRecords() as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                $record->publishSingle();
            }
            $ids[substr($key, strpos($key, '@') + 1)][] = $samples[$key];
        }
        // The sample of the files is a folder, and the forms of a file and of an image have fields of their own
        $png = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        );
        foreach ([[File::class, 'sample.txt', 'Sample'], [Image::class, 'sample.png', $png]] as [$class, $name, $content]) {
            $file = $class::create();
            $file->setFromString($content, $name);
            $file->write();
            $ids['assets/files'][] = (string) $file->ID;
        }
        return $ids;
    }
}
