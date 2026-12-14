<?php

namespace SilverStripe\Admin\Tests\Contract;

use JsonException;
use LogicException;
use Opis\JsonSchema\Errors\ErrorFormatter;
use Opis\JsonSchema\Errors\ValidationError;
use Opis\JsonSchema\Validator;

class ContractValidator
{
    private const ID_PREFIX = 'https://schemas.silverstripe.org/admin/contract/';

    private const TEST_PREFIX = 'test:';

    private const TEST_ID_PREFIX = 'https://schemas.silverstripe.org/admin/test/';

    private const SCHEMA_SUFFIX = '.schema.json';

    private Validator $validator;

    private string $schemaDir;

    public function __construct()
    {
        $this->schemaDir = __DIR__ . '/../../../contract';
        $this->validator = new Validator();
        $this->validator->setStopAtFirstError(false);
        $this->validator->setMaxErrors(100);
        $this->validator->resolver()->registerPrefix(ContractValidator::ID_PREFIX, $this->schemaDir . '/');
        $this->validator->resolver()->registerPrefix(ContractValidator::TEST_ID_PREFIX, __DIR__ . '/../Checks/schemas/');
    }

    /**
     * Returns the names of the root schemas, which leaves out the shared "common" schema
     *
     * @return string[]
     */
    public function getSchemaNames(): array
    {
        $names = [];
        foreach (glob($this->schemaDir . '/*' . ContractValidator::SCHEMA_SUFFIX) as $file) {
            $name = basename($file, ContractValidator::SCHEMA_SUFFIX);
            if ($name !== 'common') {
                $names[] = $name;
            }
        }
        sort($names);
        return $names;
    }

    /**
     * Returns the leaf errors as a list of ['path' => ..., 'keyword' => ..., 'message' => ...]
     *
     * @return array<int, array{path: string, keyword: string, message: string}>
     */
    public function validate(mixed $data, string $schema): array
    {
        if (str_starts_with($schema, ContractValidator::TEST_PREFIX)) {
            $name = substr($schema, strlen(ContractValidator::TEST_PREFIX));
            $isKnown = preg_match('/^[a-z0-9-]+$/', $name)
                && is_file(__DIR__ . '/../Checks/schemas/' . $name . ContractValidator::SCHEMA_SUFFIX);
            $uri = ContractValidator::TEST_ID_PREFIX . $name . ContractValidator::SCHEMA_SUFFIX;
        } else {
            $isKnown = in_array($schema, $this->getSchemaNames(), true);
            $uri = ContractValidator::ID_PREFIX . $schema . ContractValidator::SCHEMA_SUFFIX;
        }
        if (!$isKnown) {
            throw new LogicException("Unknown contract schema \"$schema\"");
        }
        $result = $this->validator->validate($this->toJsonValue($data), $uri);
        $error = $result->error();
        if ($error === null) {
            return [];
        }
        $formatter = new ErrorFormatter();
        $errors = [];
        foreach ($this->findLeafErrors($error) as $leaf) {
            $path = '/' . implode('/', array_map('strval', $leaf->data()->fullPath()));
            $errors[] = [
                'path' => $path,
                'keyword' => $leaf->keyword(),
                'message' => $formatter->formatErrorMessage($leaf),
            ];
        }
        return $errors;
    }

    private function toJsonValue(mixed $data): mixed
    {
        // Opis needs JSON objects as stdClass, so arrays go through an encode and decode round trip
        if (is_string($data)) {
            try {
                return json_decode($data, false, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException $e) {
                throw new LogicException('Contract data is not valid JSON: ' . $e->getMessage(), 0, $e);
            }
        }
        return json_decode(json_encode($data, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
    }

    /**
     * @return ValidationError[]
     */
    private function findLeafErrors(ValidationError $error): array
    {
        $subErrors = $error->subErrors();
        if (!$subErrors) {
            return [$error];
        }
        $leaves = [];
        foreach ($subErrors as $subError) {
            $leaves = array_merge($leaves, $this->findLeafErrors($subError));
        }
        return $leaves;
    }
}
