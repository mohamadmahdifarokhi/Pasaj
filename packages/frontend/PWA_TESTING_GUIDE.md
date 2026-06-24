# PWA Testing Guide - راهنمای تست PWA

This guide explains how to test the PWA (Progressive Web App) installation functionality for the Pasaj platform.

## Quick Test

### 1. Visual Manifest Test
Open in browser: `http://localhost:3000/manifest-test.html`

This page will:
- ✅ Validate manifest.json structure
- 📦 Display all icons
- 📄 Show manifest content
- ⚠️ Highlight any issues

### 2. Chrome DevTools Test
1. Start dev server: `npm run dev`
2. Open `http://localhost:3000` in Chrome
3. Open DevTools (F12)
4. Go to **Application** tab
5. Click **Manifest** in left sidebar
6. Verify:
   - Name: "پاساژ - پلتفرم فروش محتوا"
   - Short name: "پاساژ"
   - Start URL: "/"
   - Theme color: #0ea5e9
   - Display: standalone
   - Icons: 8 sizes shown
   - No errors or warnings

## Installation Testing

### Desktop (Chrome/Edge)

#### Method 1: Address Bar
1. Visit `http://localhost:3000`
2. Look for install icon (⊕) in address bar
3. Click to install
4. Verify app opens in standalone window

#### Method 2: Menu
1. Click three dots menu (⋮)
2. Select "Install Pasaj..." or "Install app..."
3. Click Install in dialog
4. App opens in standalone window

#### Verification
- ✅ App icon appears in taskbar/dock
- ✅ App opens without browser UI
- ✅ App name is "پاساژ"
- ✅ Theme color matches (#0ea5e9)

### Mobile (Android)

#### Chrome Installation
1. Visit site in Chrome
2. Tap "Add to Home screen" banner (if shown)
   - OR tap menu (⋮) → "Install app"
3. Confirm installation
4. App icon added to home screen

#### Verification
- ✅ Icon appears on home screen
- ✅ Icon shows correct design (پ letter)
- ✅ Tapping icon opens app in standalone mode
- ✅ No browser UI visible
- ✅ Status bar color matches theme

### Mobile (iOS)

#### Safari Installation
1. Visit site in Safari
2. Tap Share button (□↑)
3. Scroll and tap "Add to Home Screen"
4. Edit name if needed (should be "پاساژ")
5. Tap "Add"

#### Verification
- ✅ Icon appears on home screen
- ✅ Icon uses apple-touch-icon.png
- ✅ Tapping icon opens app
- ✅ App runs in standalone mode
- ✅ Status bar style is correct

## Feature Testing

### 1. App Shortcuts (Desktop/Android)

**Desktop:**
1. Install PWA
2. Right-click app icon
3. Verify shortcuts appear:
   - آپلود محتوا (Upload Content)
   - محصولات (Products)
   - آمار و تحلیل (Analytics)
4. Click each shortcut
5. Verify correct page opens

**Android:**
1. Install PWA
2. Long-press app icon
3. Verify shortcuts appear
4. Tap each shortcut
5. Verify navigation works

### 2. Share Target (Android)

**Prerequisites:**
- PWA must be installed
- Share target handler must be implemented

**Test:**
1. Open Gallery/Photos app
2. Select an image or video
3. Tap Share button
4. Look for "پاساژ" in share sheet
5. Tap "پاساژ"
6. Verify upload page opens with media

**Note:** Share target requires HTTPS in production.

### 3. Offline Functionality

**Test:**
1. Install PWA
2. Visit several pages
3. Open DevTools → Network tab
4. Check "Offline" checkbox
5. Navigate to previously visited pages
6. Verify pages load from cache

### 4. Theme Color

**Desktop:**
1. Install PWA
2. Observe window title bar color
3. Should match #0ea5e9 (blue)

**Mobile:**
1. Open PWA
2. Observe status bar color
3. Should match theme color

### 5. Orientation Lock

**Mobile:**
1. Open PWA
2. Rotate device
3. App should prefer portrait orientation
4. Landscape should still work but portrait is default

## Lighthouse PWA Audit

### Run Audit
1. Open site in Chrome
2. Open DevTools (F12)
3. Go to **Lighthouse** tab
4. Select "Progressive Web App" category
5. Click "Analyze page load"

### Expected Scores
- ✅ **Installable**: Pass
- ✅ **PWA Optimized**: Pass
- ✅ **Fast and reliable**: Pass (with service worker)
- ✅ **Works offline**: Pass (with service worker)

### Key Checks
- [x] Registers a service worker
- [x] Responds with 200 when offline
- [x] Has a web app manifest
- [x] Manifest has name
- [x] Manifest has short_name
- [x] Manifest has start_url
- [x] Manifest has display (standalone/fullscreen)
- [x] Manifest has icons (192x192 and 512x512)
- [x] Manifest has theme_color
- [x] Manifest has background_color
- [x] Content sized correctly for viewport
- [x] Has meta viewport tag
- [x] Page load fast on mobile networks

## Common Issues

### Issue: Install prompt doesn't appear

**Causes:**
- Not using HTTPS (required in production)
- Service worker not registered
- Manifest errors
- Already installed

**Solutions:**
1. Check DevTools → Application → Manifest for errors
2. Verify service worker is registered
3. Use HTTPS or localhost
4. Uninstall existing PWA and try again

### Issue: Icons not showing

**Causes:**
- Icons not generated
- Wrong file paths
- Icons not accessible

**Solutions:**
1. Run `npm run generate-icons`
2. Check `public/icons/` directory
3. Verify paths in manifest.json
4. Check browser console for 404 errors

### Issue: Wrong language/direction

**Causes:**
- Manifest lang/dir not set
- HTML lang/dir not set

**Solutions:**
1. Verify manifest.json has `"lang": "fa-IR"` and `"dir": "rtl"`
2. Verify HTML tag has `lang="fa"` and `dir="rtl"`
3. Clear cache and reload

### Issue: Share target not working

**Causes:**
- Not installed as PWA
- Not using HTTPS
- Handler not implemented

**Solutions:**
1. Install PWA first
2. Use HTTPS in production
3. Implement share target handler at `/dashboard/upload`

## Production Testing

### Pre-deployment Checklist
- [ ] All icons generated and optimized
- [ ] Manifest.json validated
- [ ] Service worker registered
- [ ] HTTPS enabled
- [ ] Lighthouse PWA audit passes
- [ ] Tested on Chrome (desktop)
- [ ] Tested on Chrome (Android)
- [ ] Tested on Safari (iOS)
- [ ] App shortcuts work
- [ ] Theme colors correct
- [ ] Offline mode works

### Post-deployment Verification
1. Visit production URL
2. Run Lighthouse audit
3. Test installation on multiple devices
4. Verify all features work
5. Check analytics for install events

## Debugging Tools

### Chrome DevTools
- **Application → Manifest**: View manifest details
- **Application → Service Workers**: Check SW status
- **Application → Storage**: View cached resources
- **Network**: Monitor requests and offline mode
- **Lighthouse**: Run PWA audit

### Firefox DevTools
- **Application → Manifest**: View manifest
- **Storage → Service Workers**: Check SW

### Safari Web Inspector
- **Storage → Application Cache**: View cached resources
- Limited PWA debugging compared to Chrome

## Resources

### Documentation
- [MDN Web App Manifests](https://developer.mozilla.org/en-US/docs/Web/Manifest)
- [Google PWA Guide](https://web.dev/progressive-web-apps/)
- [Apple PWA Guide](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)

### Tools
- [Manifest Generator](https://www.simicart.com/manifest-generator.html/)
- [PWA Builder](https://www.pwabuilder.com/)
- [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci)

### Testing Services
- [BrowserStack](https://www.browserstack.com/) - Test on real devices
- [LambdaTest](https://www.lambdatest.com/) - Cross-browser testing
- [Sauce Labs](https://saucelabs.com/) - Mobile testing

## Support Matrix

| Feature | Chrome | Edge | Firefox | Safari | Samsung |
|---------|--------|------|---------|--------|---------|
| Install | ✅ | ✅ | ⚠️ | ✅ | ✅ |
| Shortcuts | ✅ | ✅ | ❌ | ❌ | ✅ |
| Share Target | ✅ | ✅ | ❌ | ❌ | ✅ |
| Offline | ✅ | ✅ | ✅ | ✅ | ✅ |
| Theme Color | ✅ | ✅ | ❌ | ✅ | ✅ |

Legend:
- ✅ Fully supported
- ⚠️ Partial support
- ❌ Not supported

## Automated Testing

### Jest Test Example
```javascript
describe('PWA Manifest', () => {
  it('should have valid manifest.json', async () => {
    const response = await fetch('/manifest.json');
    expect(response.ok).toBe(true);
    
    const manifest = await response.json();
    expect(manifest.name).toBe('پاساژ - پلتفرم فروش محتوا');
    expect(manifest.short_name).toBe('پاساژ');
    expect(manifest.lang).toBe('fa-IR');
    expect(manifest.dir).toBe('rtl');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);
  });
});
```

### Playwright Test Example
```javascript
test('PWA installation', async ({ page, context }) => {
  await page.goto('/');
  
  // Wait for service worker
  await page.waitForFunction(() => 'serviceWorker' in navigator);
  
  // Check manifest
  const manifest = await page.evaluate(() => {
    return fetch('/manifest.json').then(r => r.json());
  });
  
  expect(manifest.name).toBe('پاساژ - پلتفرم فروش محتوا');
});
```

## Conclusion

This guide covers comprehensive testing of the Pasaj PWA implementation. Follow these steps to ensure the PWA works correctly across all supported platforms and browsers.

For issues or questions, refer to the implementation summary in `TASK_9.4_IMPLEMENTATION_SUMMARY.md`.
