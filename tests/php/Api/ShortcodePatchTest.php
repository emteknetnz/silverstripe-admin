<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Assets\Image;

class ShortcodePatchTest extends PageApiTestCase
{
    public static function providePatchStoresEachShortCodeAsItWasSent(): array
    {
        $image = '[image src="/assets/a.png" id="5" width="600" height="400"'
            . ' class="leftAlone ss-htmleditorfield-file image" title="T" alt="A" loading="eager"]';
        $embed = '[embed url="https://example.com/v?a=1&amp;b=2" thumbnail="/p.png"'
            . ' class="leftAlone ss-htmleditorfield-file embed" width="480" height="270" caption="C"]'
            . 'https://example.com/v?a=1&amp;b=2[/embed]';
        $rows = [
            'an image' => [
                'html' => '<p>' . $image . '</p>',
            ],
            'an embed' => [
                'html' => $embed,
            ],
            'an image with a caption' => [
                'html' => '<div class="captionImage leftAlone" style="width: 600px;">[image src="/a.png" id="5"]'
                    . '<p class="caption leftAlone">C</p></div>',
            ],
        ];
        $texts = [
            'an ampersand' => '"a &amp; b"',
            'angle brackets' => '"&lt;b&gt;"',
            'a single quote' => '"it\'s"',
            'dollar signs' => '"$&amp; and $1"',
            'a no-break space' => '"a&nbsp;b"',
        ];
        $captionTexts = $texts + [
            'double quotes' => '\'say "hi"\'',
            'both kinds of quotes' => "'\"it\u{2019}s\"'",
        ];
        foreach ($texts as $name => $quoted) {
            $rows["a title with $name"] = [
                'html' => '<p>[image id="5" title=' . $quoted . ']</p>',
            ];
            $rows["an alt with $name"] = [
                'html' => '<p>[image id="5" alt=' . $quoted . ']</p>',
            ];
        }
        foreach ($captionTexts as $name => $quoted) {
            $rows["a caption with $name"] = [
                'html' => '[embed url="u" caption=' . $quoted . ']u[/embed]',
            ];
        }
        return $rows;
    }

    #[DataProvider('providePatchStoresEachShortCodeAsItWasSent')]
    public function testPatchStoresEachShortCodeAsItWasSent(string $html): void
    {
        $page = $this->createPage('Home');
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => $html]);
        $this->assertStatus(200, $response);
        $this->assertSame($html, $this->decode($response)['Content']);
        $this->assertSame($html, $this->storedDraft($page->ID)->Content);
    }

    public function testPatchBreaksAShortCodeWithAnEncodedDoubleQuote(): void
    {
        $page = $this->createPage('Home');
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => '<p>[image alt="a &quot; b"]</p>']);
        $this->assertStatus(200, $response);
        $this->assertSame('<p>[image alt="a " b"]</p>', $this->decode($response)['Content']);
    }

    public static function providePatchKeepsAnImageCodeAsItWasSent(): array
    {
        return [
            'a title with double quotes' => [
                'html' => '<p>[image id="5" title=\'say "hi"\']</p>',
            ],
            'an alt with double quotes' => [
                'html' => '<p>[image id="5" alt=\'say "hi"\']</p>',
            ],
            'a title with both kinds of quotes' => [
                'html' => "<p>[image id=\"5\" title='\"it\u{2019}s\"']</p>",
            ],
            'an alt with both kinds of quotes' => [
                'html' => "<p>[image id=\"5\" alt='\"it\u{2019}s\"']</p>",
            ],
            'a title with a code in it' => [
                'html' => '<p>[image id="5" title=\'a ] b [image id="9"]\']</p>',
            ],
            'an unknown attribute with double quotes' => [
                'html' => '<p>[image id="5" data-bar=\'y "z"\']</p>',
            ],
            'commas and single quotes' => [
                'html' => '<p>[image,src="/a.png",id=\'5\']</p>',
            ],
        ];
    }

    #[DataProvider('providePatchKeepsAnImageCodeAsItWasSent')]
    public function testPatchKeepsAnImageCodeAsItWasSent(string $html): void
    {
        $page = $this->createPage('Home');
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => $html]);
        $this->assertStatus(200, $response);
        $this->assertSame($html, $this->decode($response)['Content']);
        $this->assertSame($html, $this->storedDraft($page->ID)->Content);
    }

    public function testPatchKeepsTheSrcOfAnImageWhoseFileExists(): void
    {
        $image = new Image(['Title' => 'Lost']);
        $image->write();
        $page = $this->createPage('Home');
        $this->actAs('administrator');
        $html = '<p>[image src="/old.png" id="' . $image->ID . '"]</p>';
        $response = $this->send('PATCH', $this->pageUrl($page), ['Content' => $html]);
        $this->assertStatus(200, $response);
        $this->assertSame($html, $this->storedDraft($page->ID)->Content);
    }
}
