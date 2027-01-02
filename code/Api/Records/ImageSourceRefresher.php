<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Assets\Shortcodes\ImageShortcodeProvider;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\View\Parsers\ShortcodeParser;

/**
 * Puts the present address of each file in the src of its [image] short code, and changes nothing else of the HTML.
 */
class ImageSourceRefresher
{
    use Injectable;

    // As ShortcodeParser::$attrrx, but a name has no "]", so that the scan does not go into the text after the code
    private const ATTRIBUTE_REGEX = '/\G[\s,]*([^\s\/\'"=,\]]+)\s*=\s*(?:\'([^\']*)\'|"([^"]*)"|([^\s,\]]+))/';

    public function refresh(string $html): string
    {
        if (!str_contains($html, '[image')) {
            return $html;
        }
        // The parser leaves out a code in an attribute of an element, and marks an escaped one
        $parser = ShortcodeParser::create()->register('image', [ImageShortcodeProvider::class, 'regenerate_shortcode']);
        $addresses = [];
        // From the last code to the first, so that the offsets before a change stay right
        foreach (array_reverse($parser->extractTags($html)) as $tag) {
            if ($tag['open'] !== 'image' || $tag['escaped']) {
                continue;
            }
            $nameEnd = $tag['s'] + strlen('[image');
            [$id, $sources] = $this->readAttributes($html, $nameEnd);
            if ($id === null) {
                continue;
            }
            if (!array_key_exists($id, $addresses)) {
                $address = $this->findAddress($id);
                $addresses[$id] = $address === null ? null : htmlspecialchars($address, ENT_QUOTES, 'UTF-8', false);
            }
            $address = $addresses[$id];
            if ($address === null) {
                continue;
            }
            foreach (array_reverse($sources) as [$value, $offset, $isBare]) {
                $html = substr_replace($html, $isBare ? '"' . $address . '"' : $address, $offset, strlen($value));
            }
            if (!$sources) {
                $html = substr_replace($html, ' src="' . $address . '"', $nameEnd, 0);
            }
        }
        return $html;
    }

    /**
     * The address, not encoded for HTML, that ImageShortcodeProvider::regenerate_shortcode() writes for a file ID
     */
    public function findAddress(string $id): ?string
    {
        $file = ImageShortcodeProvider::find_shortcode_record(['id' => $id]);
        $url = $file?->getURL(ImageShortcodeProvider::config()->get('allow_session_grant'));
        return $url ?: null;
    }

    /**
     * @return array{?string, list<array{string, int, bool}>} The id, and each src value with its offset and whether
     * it has no quotes
     */
    private function readAttributes(string $html, int $offset): array
    {
        $id = null;
        $sources = [];
        while (preg_match(ImageSourceRefresher::ATTRIBUTE_REGEX, $html, $match, PREG_OFFSET_CAPTURE | PREG_UNMATCHED_AS_NULL, $offset)) {
            $offset += strlen($match[0][0]);
            [$value, $valueOffset] = isset($match[2][0]) ? $match[2] : (isset($match[3][0]) ? $match[3] : $match[4]);
            if ($match[1][0] === 'id') {
                $id = $value;
            } elseif ($match[1][0] === 'src') {
                $sources[] = [$value, $valueOffset, isset($match[4][0])];
            }
        }
        return [$id, $sources];
    }
}
