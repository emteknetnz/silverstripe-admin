<?php

namespace SilverStripe\Admin\Tests\Contract;

use InvalidArgumentException;
use SilverStripe\Control\Director;
use SilverStripe\Core\Environment;
use stdClass;

trait ContractAssertions
{
    public function assertMatchesContract(mixed $data, string $schema, string $message = ''): void
    {
        $errors = (new ContractValidator())->validate($data, $schema);
        if (!$errors) {
            $this->addToAssertionCount(1);
            return;
        }
        $lines = ($message !== '' ? $message . "\n" : '') . "Data does not match contract schema \"$schema\":";
        foreach ($errors as $error) {
            $lines .= "\n{$error['path']} [{$error['keyword']}] {$error['message']}";
        }
        $this->fail($lines);
    }

    /**
     * Writes the data, normalised, to <fixture dir>/<schema>.<label>.json when SS_CONTRACT_RECORD is set
     */
    public function recordContractFixture(mixed $data, string $schema, string $label): void
    {
        if (!Environment::getEnv('SS_CONTRACT_RECORD')) {
            return;
        }
        if (!preg_match('/^[a-z0-9-]+$/', $label)) {
            throw new InvalidArgumentException("Fixture label \"$label\" must match [a-z0-9-]+");
        }
        $this->assertMatchesContract($data, $schema);
        $document = is_string($data) ? json_decode($data) : json_decode(json_encode($data));
        $idMap = [];
        $this->collectFixtureIds($document, $idMap);
        $document = $this->normaliseFixtureValue($document, $idMap);
        $json = json_encode($document, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $json = preg_replace_callback(
            '/^( +)/m',
            fn(array $matches) => str_repeat(' ', intdiv(strlen($matches[1]), 2)),
            $json
        );
        $dir = $this->getContractFixtureDir();
        if (!is_dir($dir)) {
            mkdir($dir, 0777, true);
        }
        file_put_contents("$dir/$schema.$label.json", $json . "\n");
    }

    protected function getContractFixtureDir(): string
    {
        $dir = Environment::getEnv('SS_CONTRACT_FIXTURE_DIR');
        return $dir ? (string) $dir : __DIR__ . '/../../fixtures/api';
    }

    /**
     * The `value` of a form state entry named like a has_one key (ImageID) is a record ID, as the `ID` in a picker is
     */
    private function fixtureChildKey(stdClass $parent, string $key): string
    {
        $name = $parent->name ?? null;
        return $key === 'value' && is_string($name) && str_ends_with($name, 'ID') ? 'ID' : $key;
    }

    private function collectFixtureIds(mixed $value, array &$idMap, string $key = ''): void
    {
        if (is_int($value)) {
            $isIdKey = $key === 'ID' || $key === 'id' || str_ends_with($key, 'ID')
                || $key === 'ids' || $key === 'removed';
            if ($isIdKey && $value !== 0 && !isset($idMap[$value])) {
                $idMap[$value] = count($idMap) + 1;
            }
            return;
        }
        if (is_string($value)) {
            // A form name holds its record ID, as in ApiForm_fields-records_9, with no ID key beside it
            if (preg_match('/^(?:Form_)?ApiForm_[\w-]+_(\d+)/', $value, $matches)) {
                $id = (int) $matches[1];
                $idMap[$id] ??= count($idMap) + 1;
            }
            return;
        }
        if ($value instanceof stdClass) {
            foreach (get_object_vars($value) as $childKey => $child) {
                $this->collectFixtureIds($child, $idMap, $this->fixtureChildKey($value, (string) $childKey));
            }
        } elseif (is_array($value)) {
            foreach ($value as $child) {
                $this->collectFixtureIds($child, $idMap, $key);
            }
        }
    }

    private function normaliseFixtureValue(mixed $value, array $idMap, string $key = ''): mixed
    {
        if (is_int($value)) {
            $isIdKey = $key === 'ID' || $key === 'id' || str_ends_with($key, 'ID')
                || $key === 'ids' || $key === 'removed';
            return $isIdKey && isset($idMap[$value]) ? $idMap[$value] : $value;
        }
        if (is_string($value)) {
            return $this->normaliseFixtureString($value, $key, $idMap);
        }
        if ($value instanceof stdClass) {
            $result = new stdClass();
            foreach (get_object_vars($value) as $childKey => $child) {
                $result->{$childKey} = $this->normaliseFixtureValue($child, $idMap, $this->fixtureChildKey($value, (string) $childKey));
            }
            return $result;
        }
        if (is_array($value)) {
            return array_map(fn(mixed $child) => $this->normaliseFixtureValue($child, $idMap, $key), $value);
        }
        return $value;
    }

    private function normaliseFixtureString(string $value, string $key, array $idMap): string
    {
        if ($key === 'csrfToken' || $key === 'etag') {
            return "<$key>";
        }
        if ($key === 'data-config') {
            return $this->normaliseEditorOptions($value);
        }
        if ($key === 'logoutUrl') {
            return preg_replace('/SecurityID=[^&#]*/', 'SecurityID=<SecurityID>', $value);
        }
        if (str_starts_with($value, '2026-03-04')) {
            // The fixed dates of the date, time and datetime test fields: a client test needs the real forms
            return $value;
        }
        if (preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/', $value)) {
            return '2000-01-01 00:00:00';
        }
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return '2000-01-01';
        }
        $value = preg_replace('/\?h=[0-9a-f]{12}/', '?h=000000000000', $value);
        $value = preg_replace_callback(
            '/^((?:Form_)?ApiForm_[\w-]+_)(\d+)/',
            fn(array $matches) => $matches[1] . ($idMap[(int) $matches[2]] ?? $matches[2]),
            $value
        );
        if (str_starts_with($value, '/')) {
            $value = preg_replace_callback(
                '#(?<=/)\d+(?=[/?]|$)#',
                fn(array $matches) => (string) ($idMap[(int) $matches[0]] ?? $matches[0]),
                $value
            );
        }
        return $value;
    }

    /**
     * The editor options are a JSON string that holds the site's address and file modification times
     */
    private function normaliseEditorOptions(string $json): string
    {
        $options = json_decode($json, true);
        if (!is_array($options)) {
            return $json;
        }
        $base = rtrim(Director::absoluteBaseURL(), '/');
        array_walk_recursive($options, function (mixed &$option) use ($base) {
            if (is_string($option)) {
                $option = preg_replace('/\?m=\d+/', '?m=0', str_replace($base, '<base>', $option));
            }
        });
        return json_encode($options);
    }
}
