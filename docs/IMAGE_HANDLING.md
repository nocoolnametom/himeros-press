# Image Handling Specifications

This document defines how HimerosPress handles images at different stages of the workflow.

## Overview

HimerosPress uses two different approaches for image optimization:

1. **Downloaded Cover Images**: Optimized during download/add (permanent)
2. **Story Content Images**: Optimized during EPUB build (temporary copies)

## 1. Downloaded Cover Images

### When Applied
- During `himeros-press add` command
- During parser's `downloadStory()` method
- When fetching cover metadata from remote sources

### Optimization Process
Downloaded cover images are **permanently optimized** and saved directly:

```typescript
// During download/add:
const coverImage = await downloadCoverImage(url);
const optimizedCover = await optimizeForEPUB(coverImage, {
  maxWidth: 1600,
  maxHeight: 2400,
  quality: 85,
  format: 'jpeg'
});
await saveCover(volumePath, storyName, optimizedCover);
```

### Specifications

| Property | Value | Reasoning |
|----------|-------|-----------|
| **Max Width** | 1600px | Standard EPUB cover width |
| **Max Height** | 2400px | Standard EPUB cover height (2:3 ratio) |
| **Aspect Ratio** | Maintained | Prevents distortion |
| **Format** | JPEG | Best for photographs |
| **Quality** | 85% | Optimal balance of size/quality |
| **Color Space** | RGB | EPUB requirement |
| **DPI** | 72-96 | Screen display (not print) |

### Why Permanent Optimization?

- ✅ One-time process during download
- ✅ No need to keep massive originals (typically 3000x4500+)
- ✅ Reduces storage requirements
- ✅ Faster subsequent EPUB builds
- ✅ User will never perceive the difference on e-readers

### ImageMagick Command Example

```bash
magick cover-original.jpg \
  -resize 1600x2400\> \
  -quality 85 \
  -colorspace RGB \
  -sampling-factor 4:2:0 \
  -strip \
  cover.jpg
```

**Flags explained:**
- `-resize 1600x2400\>` - Resize only if larger (maintains aspect ratio)
- `-quality 85` - JPEG quality (85% is optimal)
- `-colorspace RGB` - Ensure RGB color space
- `-sampling-factor 4:2:0` - Chroma subsampling for smaller files
- `-strip` - Remove EXIF data and metadata

---

## 2. Story Content Images

### When Applied
- During EPUB build process (Phase 11/12)
- After all text processing is complete
- Before Pandoc conversion

### Optimization Process
Story content images are **temporarily optimized** for each build:

```typescript
// During EPUB build:
const storyImages = collectImagesFromMetadata(story);
const tempDir = await createTempBuildDir();

for (const imagePath of storyImages) {
  const optimized = await optimizeForEPUB(imagePath, {
    maxWidth: 1200,
    maxHeight: 1800,
    quality: 85
  });
  await copyToTempDir(tempDir, optimized);
}

// Original files remain untouched
```

### Specifications

| Property | Value | Reasoning |
|----------|-------|-----------|
| **Max Width** | 1200px | Suitable for content images |
| **Max Height** | 1800px | Allows for taller images |
| **Format** | JPEG (photos) / PNG (line art) | Format-appropriate |
| **Quality** | 85% (JPEG) / Optimized (PNG) | Balance size/quality |
| **Color Space** | RGB | EPUB requirement |
| **Originals** | **NEVER MODIFIED** | Preserved for future use |

### Why Temporary Optimization?

- ✅ Preserves original high-quality images
- ✅ Allows for different optimization in future formats
- ✅ Enables re-processing with better algorithms later
- ✅ User maintains full control over source files
- ✅ Only EPUB gets optimized copies

### Build Process Flow

```
1. Collect images from story metadata
2. Create temporary build directory
3. Copy and optimize images to temp dir
4. Build EPUB using temp images
5. Clean up temp directory
6. Original images remain unchanged
```

### ImageMagick Command Example

```bash
# For photographs
magick story-image.jpg \
  -resize 1200x1800\> \
  -quality 85 \
  -colorspace RGB \
  -strip \
  build/temp/images/story-image.jpg

# For line art / diagrams
magick diagram.png \
  -resize 1200x1800\> \
  -colors 256 \
  -strip \
  build/temp/images/diagram.png
```

---

## Image Format Selection

### Decision Tree

```
Is it a cover image?
├─ YES → JPEG (85% quality)
└─ NO → Is it line art / diagram / text?
    ├─ YES → PNG (optimized palette)
    └─ NO → JPEG (85% quality)
```

### Format Guidelines

| Image Type | Format | Reasoning |
|------------|--------|-----------|
| Cover photos | JPEG | Best compression for photos |
| Story photos | JPEG | Best compression for photos |
| Diagrams | PNG | Preserves sharp lines |
| Screenshots | PNG | Preserves text clarity |
| Line art | PNG | No compression artifacts |

---

## Storage Locations

### Downloaded Covers
```
<volume>/
  <author>/
    <story>.md
    <story>.yaml
    <story>-cover.jpg    ← Optimized on download
```

### Story Content Images
```
<volume>/
  <author>/
    images/
      image1.jpg         ← Original (never modified)
      image2.png         ← Original (never modified)
```

### Build Temp Directory
```
build/
  temp/
    <volume>/
      images/
        image1.jpg       ← Optimized copy (deleted after build)
        image2.png       ← Optimized copy (deleted after build)
```

---

## Implementation Phases

### Phase 4/8: Parser & Add Command
- [ ] Implement cover image downloading
- [ ] Implement cover optimization on download
- [ ] Save optimized cover directly
- [ ] No need to keep original

### Phase 11/12: EPUB Build
- [ ] Collect images from story metadata
- [ ] Create temporary build directory
- [ ] Copy and optimize images to temp
- [ ] Build EPUB with optimized images
- [ ] Clean up temp directory
- [ ] Verify originals untouched

---

## Image Optimization Utility

### Interface

```typescript
/**
 * Optimize image for EPUB
 */
export interface ImageOptimizationOptions {
  /** Maximum width in pixels */
  maxWidth: number;
  /** Maximum height in pixels */
  maxHeight: number;
  /** JPEG quality (1-100) */
  quality?: number;
  /** Output format (auto-detect if not specified) */
  format?: 'jpeg' | 'png';
  /** Strip metadata */
  stripMetadata?: boolean;
}

export async function optimizeImageForEPUB(
  inputPath: string,
  outputPath: string,
  options: ImageOptimizationOptions
): Promise<{
  originalSize: number;
  optimizedSize: number;
  dimensions: { width: number; height: number };
  format: string;
}>;
```

### Usage Examples

```typescript
// Cover image (permanent)
await optimizeImageForEPUB(
  downloadedCover,
  'vol1/Author/story-cover.jpg',
  { maxWidth: 1600, maxHeight: 2400, quality: 85 }
);

// Story image (temporary)
await optimizeImageForEPUB(
  'vol1/Author/images/photo.jpg',
  'build/temp/vol1/images/photo.jpg',
  { maxWidth: 1200, maxHeight: 1800, quality: 85 }
);
```

---

## Quality Assurance

### Tests Required

1. **Cover Download Tests**
   - [ ] Download large cover → optimized to spec
   - [ ] Download small cover → not upscaled
   - [ ] Verify JPEG quality
   - [ ] Verify dimensions within limits
   - [ ] Verify metadata stripped

2. **Story Image Build Tests**
   - [ ] Original files never modified
   - [ ] Temp copies created correctly
   - [ ] Temp copies optimized to spec
   - [ ] Temp directory cleaned up
   - [ ] Multiple builds don't interfere

3. **Format Selection Tests**
   - [ ] Photos → JPEG
   - [ ] Line art → PNG
   - [ ] Format detection accuracy

---

## Performance Considerations

### Optimization Speed
- **ImageMagick**: Fast, parallel processing capable
- **Typical time**: 0.1-0.5 seconds per image
- **Batch processing**: Process multiple images in parallel

### Storage Savings
- **Cover images**: 80-95% size reduction (4MB → 200KB typical)
- **Story images**: 70-90% size reduction
- **EPUB size impact**: Significant (10-50MB → 2-5MB typical)

---

## References

- [EPUB 3.3 Specification - Images](https://www.w3.org/TR/epub-33/)
- [ImageMagick Documentation](https://imagemagick.org/script/command-line-options.php)
- [JPEG Quality vs File Size](https://photo.stackexchange.com/questions/30243)
- [EPUB Best Practices - Images](https://www.publishinglab.nl/blog/2018/08/15/best-practices-for-image-handling-in-epub/)
