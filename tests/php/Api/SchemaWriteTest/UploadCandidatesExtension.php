<?php

namespace SilverStripe\Admin\Tests\Api\SchemaWriteTest;

use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Image;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Model\List\SS_List;

/**
 * @extends Extension<UploadField>
 */
class UploadCandidatesExtension extends Extension implements TestOnly
{
    public static bool $isOffering = true;

    public function getOptionSource(): ?SS_List
    {
        return UploadCandidatesExtension::$isOffering ? Image::get() : null;
    }
}
