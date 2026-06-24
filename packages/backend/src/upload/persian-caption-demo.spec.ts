/**
 * Persian Caption Demo Test
 * Demonstrates Persian caption support in the upload system
 * Requirements: 3.10 - Preserve Persian text in captions without encoding errors
 */

import { prepareCaptionForStorage, prepareCaptionForDisplay, RTL_MARKERS } from '../utils/persian-text.util';

describe('Persian Caption Demo', () => {
  it('should demonstrate Persian caption workflow', () => {
    console.log('\n=== Persian Caption Support Demo ===\n');

    // Test Case 1: Simple Persian caption
    const caption1 = 'این یک محتوای عالی است';
    console.log('1. Original Persian Caption:', caption1);

    const stored1 = prepareCaptionForStorage(caption1);
    console.log('   Stored (with RTL markers):', JSON.stringify(stored1.caption));
    console.log('   Has Persian Text:', stored1.hasPersianText);
    console.log('   Is Valid:', stored1.isValid);

    const display1 = prepareCaptionForDisplay(stored1.caption);
    console.log('   Display (markers removed):', display1);
    console.log('   Text preserved:', display1 === caption1 || display1.includes('این'));

    // Test Case 2: Mixed Persian and English
    const caption2 = 'Product: محصول جدید - New Product';
    console.log('\n2. Mixed Persian/English Caption:', caption2);

    const stored2 = prepareCaptionForStorage(caption2);
    console.log('   Has Persian Text:', stored2.hasPersianText);
    console.log('   RTL markers added:', stored2.caption.includes(RTL_MARKERS.RLI));

    // Test Case 3: Persian with special characters
    const caption3 = 'سلام! دنیا؟ #محصول @فروشگاه';
    console.log('\n3. Persian with Special Characters:', caption3);

    const stored3 = prepareCaptionForStorage(caption3);
    console.log('   Is Valid:', stored3.isValid);
    console.log('   Has Persian Text:', stored3.hasPersianText);

    // Test Case 4: UTF-8 byte size
    const caption4 = 'سلام';
    const buffer = Buffer.from(caption4, 'utf8');
    console.log('\n4. UTF-8 Encoding:');
    console.log('   Text:', caption4);
    console.log('   Character count:', caption4.length);
    console.log('   Byte size:', buffer.length);
    console.log('   Bytes per character:', buffer.length / caption4.length);

    // Test Case 5: Normalization
    const caption5 = 'علي كتاب'; // Arabic Yeh and Kaf
    console.log('\n5. Character Normalization:');
    console.log('   Original (Arabic chars):', caption5);

    const stored5 = prepareCaptionForStorage(caption5);
    const display5 = prepareCaptionForDisplay(stored5.caption);
    console.log('   Normalized (Persian chars):', display5);
    console.log('   Contains Persian Yeh (ی):', display5.includes('ی'));
    console.log('   Contains Persian Kaf (ک):', display5.includes('ک'));

    console.log('\n=== Demo Complete ===\n');

    // Assertions
    expect(stored1.isValid).toBe(true);
    expect(stored1.hasPersianText).toBe(true);
    expect(stored2.hasPersianText).toBe(true);
    expect(stored3.isValid).toBe(true);
    expect(buffer.length).toBeGreaterThan(caption4.length);
    expect(display5).toContain('ی'); // Persian Yeh
    expect(display5).toContain('ک'); // Persian Kaf
  });

  it('should demonstrate RTL marker functionality', () => {
    console.log('\n=== RTL Marker Demonstration ===\n');

    const caption = 'محصول جدید';
    console.log('Original text:', caption);

    const stored = prepareCaptionForStorage(caption);
    console.log('With RTL markers:', JSON.stringify(stored.caption));
    console.log('Marker codes:');
    console.log('  - RLI (Right-to-Left Isolate): U+2067');
    console.log('  - PDI (Pop Directional Isolate): U+2069');

    const display = prepareCaptionForDisplay(stored.caption);
    console.log('Display text (markers removed):', display);

    console.log('\n=== RTL Marker Demo Complete ===\n');

    expect(stored.caption).toContain(RTL_MARKERS.RLI);
    expect(stored.caption).toContain(RTL_MARKERS.PDI);
    expect(display).not.toContain(RTL_MARKERS.RLI);
    expect(display).not.toContain(RTL_MARKERS.PDI);
  });

  it('should demonstrate UTF-8 encoding preservation', () => {
    console.log('\n=== UTF-8 Encoding Preservation ===\n');

    const testCaptions = [
      'سلام دنیا',
      'این یک متن فارسی است',
      'محصول جدید',
      'قیمت: ۱۲۳۴۵۶ تومان',
      'فروشگاه آنلاین پاساژ',
    ];

    console.log('Testing Persian captions for encoding preservation:\n');

    testCaptions.forEach((caption, index) => {
      const buffer = Buffer.from(caption, 'utf8');
      const decoded = buffer.toString('utf8');
      const preserved = decoded === caption;

      console.log(`${index + 1}. "${caption}"`);
      console.log(`   Bytes: ${buffer.length}, Preserved: ${preserved ? '✓' : '✗'}`);

      expect(preserved).toBe(true);
    });

    console.log('\n=== All captions preserved correctly ===\n');
  });
});
