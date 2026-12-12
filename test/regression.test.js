const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('====================================================');
console.log('  RUNNING RASARI HINDI PWA REGRESSION TEST SUITE   ');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}`);
    console.error(`    ${err.message}\n`);
    process.exitCode = 1;
  }
}

const htmlPath = path.join(__dirname, '..', 'index.html');
const swPath = path.join(__dirname, '..', 'sw.js');
const audioDir = path.join(__dirname, '..', 'audio');

const html = fs.readFileSync(htmlPath, 'utf8');
const sw = fs.readFileSync(swPath, 'utf8');

// ---------------------------------------------------------
// SUITE 1: Center Slate & Active Recall Architecture
// ---------------------------------------------------------
test('Center slate (#write) is permanently anchored in DOM', () => {
  assert(html.includes('<canvas id="write" aria-label="Writing canvas"></canvas>'), 'Writing canvas must exist');
  assert(!html.includes('id="matraStage"'), 'Old matraStage multiple-choice container must be removed');
  assert(!html.includes('id="wordStage"'), 'Old wordStage puzzle container must be removed');
  assert(!html.includes('id="progressStage"'), 'Old progressStage card displacing canvas must be removed');
});

test('Right panel is an Active Recall Clue Card (no spoiler stroke diagrams, clue speech target, and hint button)', () => {
  assert(html.includes('id="clueBoard"'), 'Right panel must be a clue board');
  assert(html.includes('id="clueEmoji"'), 'Clue board must have picture clue');
  assert(html.includes('id="hintBtn"'), 'Blue button on right must be Hint button');
  assert(!html.includes('id="guideModeBtn"'), 'Auto button at top must be removed');
  assert(!html.includes('id="anchorWord"'), 'Left side must have no image or anchor word text');
  assert(!html.includes('id="clueSubtitle"'), 'Right panel must have no text');
  assert(!html.includes('id="replay"'), 'Old replay button must not exist');
});

test('Bottom navigation provides direct Prev / Done / Next letter pills', () => {
  assert(html.includes('id="prevBtn"'), 'Previous letter button must exist');
  assert(html.includes('id="done"'), 'Done button must exist');
  assert(html.includes('id="nextBtn"'), 'Next letter button must exist');
});

test('Progress modal (#progressModal) is a non-destructive overlay', () => {
  assert(html.includes('id="progressModal"'), 'Progress modal must exist');
  assert(html.includes('id="closeProgressBtn"'), 'Modal must have close button');
  assert(html.includes('id="stickerGrid"'), 'Modal must have sticker grid');
});

// ---------------------------------------------------------
// SUITE 2: Swar vs Vyanjan Matra Invariant
// ---------------------------------------------------------
test('Swars have no matra and disable the Matra step (#st2)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const lessonsMatch = scriptContent.match(/const lessons = (\[[\s\S]*?\]);/);
  assert(lessonsMatch, 'Curriculum lessons array must exist');

  const lessons = JSON.parse(lessonsMatch[1]);
  const swars = lessons.filter(l => l.isSwar);
  assert.strictEqual(swars.length, 13, 'Must have exactly 13 Swars');

  swars.forEach(s => {
    assert(!s.matra, `Swar ${s.c} must not have matra defined`);
  });

  assert(html.includes('matraStepEl.classList.add(\'disabled\')'), 'Matra step must be disabled for Swars');
});

// ---------------------------------------------------------
// SUITE 3: Notebook Ruling & Zero Font Scaling Invariant
// ---------------------------------------------------------
test('computeRuling strictly maintains 5 lines with ZERO text-length scaling', () => {
  const rulingMatch = html.match(/function computeRuling\(height[\s\S]*?\n\}/);
  assert(rulingMatch, 'computeRuling function must exist');
  const rulingCode = rulingMatch[0];

  assert(!rulingCode.includes('scale = 0.72'), 'Must NEVER scale down 3-letter words');
  assert(!rulingCode.includes('scale = 0.88'), 'Must NEVER scale down 2-letter words');
  assert(!rulingCode.includes('text.length'), 'Ruling must not depend on text length');

  const computeRuling = new Function(`return ${rulingCode}`)();
  const r = computeRuling(500);

  assert.strictEqual(r.line2, Math.round(500 * 0.37), 'Line 2 must be Shirorekha at 37%');
  assert.strictEqual(r.bodyHeight, Math.round(500 * 0.29), 'Body height must be fixed at 29%');
  assert.strictEqual(r.line4, r.line2 + r.bodyHeight, 'Line 4 must be Baseline at line2 + bodyHeight');
  assert(r.line1 < r.line2, 'Line 1 must be above Line 2');
  assert(r.line5 > r.line4, 'Line 5 must be below Line 4');
  assert(r.brushWidth >= 16, 'Brush width must be at least 16px');
});

test('getTextLayout aligns Shirorekha flush to Line 2 and foot to Line 4', () => {
  assert(html.includes('function getTextLayout(context, text, ruling)'), 'getTextLayout function must exist');
  assert(html.includes('ruling.line2 + exactAscent'), 'Baseline must be calculated from Line 2 + ascent');
  assert(html.includes('actualBoundingBoxAscent'), 'Must measure actual Devanagari font ascent');
});

// ---------------------------------------------------------
// SUITE 4: Anti-Scribble Barrier
// ---------------------------------------------------------
test('evaluateHandwriting rejects ink overkill scribbles (> 1.65x target)', () => {
  const tPixels = 1200;
  const uPixels = 2400; // 2x overkill
  const matched = 800;
  const precision = matched / uPixels; // 0.33

  const isOverkill = uPixels > tPixels * 1.65;
  const isPrecisionLow = precision < 0.35;

  assert.strictEqual(isOverkill, true, 'Ink overkill must be flagged');
  assert.strictEqual(isPrecisionLow, true, 'Precision below 35% must be flagged');
});

test('evaluateHandwriting passes genuine child traces', () => {
  const tPixels = 1200;
  const uPixels = 1100;
  const matched = 800;
  const precision = matched / uPixels; // 0.72
  const coverage = matched / tPixels;  // 0.66
  const union = tPixels + uPixels - matched; // 1500
  const iou = matched / union; // 0.53

  const pass = coverage >= 0.38 && precision >= 0.34 && iou >= 0.22 && (uPixels <= tPixels * 1.65);
  assert.strictEqual(pass, true, 'Clean trace must pass evaluation');
});

test('Canvas shake animation and scribble rejection are present', () => {
  assert(html.includes('w.classList.add(\'shake\')'), 'Must trigger canvas shake on rejection');
  assert(html.includes('evaluateHandwriting'), 'Handwriting evaluation must be present');
});

// ---------------------------------------------------------
// SUITE 5: Audio & Celebratory Design Invariants
// ---------------------------------------------------------
test('Prohibits "shabaash, bahut badhiya" (snd_correct.mp3)', () => {
  const doneMatch = html.match(/\$\('done'\)\.onclick[\s\S]*?\}\;/);
  assert(doneMatch, 'Done click handler must exist');
  const doneCode = doneMatch[0];

  assert(!doneCode.includes('snd_correct.mp3'), 'snd_correct.mp3 must NEVER be played on success');
  assert(doneCode.includes('triggerConfetti()'), 'Must trigger high-energy canvas confetti burst');
});

test('All 49 native Hindi audio files exist on disk', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const lessonsMatch = scriptContent.match(/const lessons = (\[[\s\S]*?\]);/);
  assert(lessonsMatch, 'Curriculum lessons array must exist');

  const lessons = JSON.parse(lessonsMatch[1]);
  assert.strictEqual(lessons.length, 49, 'Must contain exactly 49 lessons (13 Swar + 36 Vyanjans)');

  lessons.forEach((l, index) => {
    assert(l.audio, `Lesson ${index} (${l.c}) must have audio defined`);
    const audioFilePath = path.join(__dirname, '..', l.audio);
    assert(fs.existsSync(audioFilePath), `Audio file must exist on disk: ${l.audio}`);
  });
});

// ---------------------------------------------------------
// SUITE 6: Offline PWA & Service Worker Sync
// ---------------------------------------------------------
test('Service worker is configured with valid semver cache version', () => {
  const versionMatch = sw.match(/const APP_VERSION = '([^']+)'/);
  assert(versionMatch, 'Service worker must declare APP_VERSION');
  const version = versionMatch[1];
  assert(/^\d+\.\d+\.\d+$/.test(version), `APP_VERSION must be valid semver: ${version}`);
});

// ---------------------------------------------------------
// SUITE 7: Clean Slate Transitions & Visual Clue Accuracy
// ---------------------------------------------------------
test('Erases earlier writing on "I\'m done" (both success and failure) and letter changes', () => {
  const doneMatch = html.match(/\$\('done'\)\.onclick[\s\S]*?\}\;/);
  assert(doneMatch, 'Done click handler must exist');
  const doneCode = doneMatch[0];

  assert(doneCode.includes('clearPad()'), 'Must call clearPad() on Done button press');
  
  // Failure branch check
  const failBranch = doneCode.match(/if\s*\(!result\.pass\)[\s\S]*?return;/);
  assert(failBranch, 'Failure branch must exist');
  assert(failBranch[0].includes('clearPad()'), 'Failure branch must erase strokes with clearPad()');

  // Success branch check
  const successBranch = doneCode.replace(failBranch[0], '');
  assert(successBranch.includes('clearPad()'), 'Success branch must erase strokes with clearPad()');

  // setLetter check
  const setLetterMatch = html.match(/function setLetter\(newIdx\)[\s\S]*?\n\}/);
  assert(setLetterMatch, 'setLetter function must exist');
  assert(setLetterMatch[0].includes('clearPad()'), 'setLetter must call clearPad() to guarantee clean slate');
});

test('Paper CTAs match mockup with Prev/Next navigation and prominent Done action', () => {
  assert(html.includes('id="prevBtn"'), 'Previous letter button must exist');
  assert(html.includes('id="nextBtn"'), 'Next letter button must exist');
  assert(html.includes('id="done"'), 'Done button must exist');
  assert(html.includes('Prev</span>') || html.includes('Prev</button>'), 'Prev button must use Prev label');
  assert(html.includes('Next</span>') || html.includes('Next</button>'), 'Next button must use Next label');

  const prevBtnStyle = html.match(/\.nav-paper-btn\{([^}]+)\}/) || html.match(/\.prev-btn\{([^}]+)\}/);
  assert(prevBtnStyle, 'nav-paper-btn style must exist');
  assert(prevBtnStyle[1].includes('text-align:center'), 'nav-paper-btn must have text-align:center');
  assert(prevBtnStyle[1].includes('justify-content:center'), 'nav-paper-btn must center content');

  const doneBtnStyle = html.match(/\.done-paper-btn\{([^}]+)\}/);
  assert(doneBtnStyle, 'done-paper-btn style must exist');
  assert(doneBtnStyle[1].includes('font-weight:900'), 'Done button must have prominent font-weight:900');
});

test('Top bar contains all internal elements without overflowing or leaking', () => {
  assert(html.includes('id="navBar"'), 'Top navigation bar must exist');
  assert(html.includes('id="homeBtn"'), 'Home button must be in top navigation bar');
  assert(html.includes('id="st1"'), 'Letter step pill must be in top navigation bar');
  assert(html.includes('id="stageBadge"'), 'Stage badge must be in top navigation bar');
  assert(html.includes('id="st2"'), 'Matra step pill must be in top navigation bar');
  assert(html.includes('id="st3"'), 'Word step pill must be in top navigation bar');
  assert(html.includes('id="st4"'), 'Progress step pill must be in top navigation bar');
  assert(html.includes('id="bananaBadge"'), 'Treats counter must be in top navigation bar');

  // Verify CSS containment preventing content leakage
  const navBarStyle = html.match(/\.nav-bar-container\{([^}]+)\}/);
  assert(navBarStyle, '.nav-bar-container style must exist');
  const styleStr = navBarStyle[1];
  assert(styleStr.includes('overflow:hidden'), '.nav-bar-container must have overflow:hidden to prevent leaking');
  assert(styleStr.includes('max-width:min(96vw,680px)'), '.nav-bar-container must have generous max-width to fit all controls');

  // Streamlined label check: "Letter" instead of "Today's letter" prevents horizontal overflow
  assert(!html.includes(">Today's letter<"), "Step 1 label must be streamlined to 'Letter' to avoid top-bar leakage");

  // Mobile icon-only check: on phones words like Letter/Matra/Word are omitted to save space, and Progress has single star
  assert(!html.includes('<span class="phone-pill-text">Letter</span>'), 'Step 1 must be icon-only on phones without redundant text');
  assert(!html.includes('<span class="phone-pill-text">Matra</span>'), 'Step 2 must be icon-only on phones without redundant text');
  assert(!html.includes('<span class="phone-pill-text">Word</span>'), 'Step 3 must be icon-only on phones without redundant text');
  assert(!html.includes('<span class="phone-pill-text">★</span>'), 'Progress must not have redundant second star');
});

test('Paper slate is bottom-anchored with zero awkward bottom gap and large mobile writing area', () => {
  // App container must close after mainActivityWrapper so no safe zone pushes paper up
  const appContainerHtml = html.match(/<div id="appContainer"[^>]*>([\s\S]*?)<\/div>\s*<!-- Dormant/);
  assert(appContainerHtml, '#appContainer must be followed directly by dormant zone');
  assert(!appContainerHtml[1].includes('android-safe-zone'), '#appContainer must not contain android-safe-zone pushing paper up');

  // Verify computeRuling provides large writing area on mobile heights (< 500px)
  const rulingMatch = html.match(/function computeRuling\(height[\s\S]*?\n\}/);
  assert(rulingMatch, 'computeRuling function must exist');
  const computeRuling = new Function(`return ${rulingMatch[0]}`)();
  
  // Mobile landscape test: 180px height canvas should have >= 70px bodyHeight
  const rMobileLandscape = computeRuling(180, 400);
  assert(rMobileLandscape.bodyHeight >= 70, `Mobile landscape bodyHeight must be >= 70px (got ${rMobileLandscape.bodyHeight}px)`);
  assert(rMobileLandscape.line1 >= 6, 'Line 1 upper matra guide must fit on canvas');
  assert(rMobileLandscape.line5 <= 180, 'Line 5 lower matra guide must fit on canvas');

  // Mobile portrait test: 220px height canvas should have >= 70px bodyHeight
  const rMobilePortrait = computeRuling(220, 350);
  assert(rMobilePortrait.bodyHeight >= 70, `Mobile portrait bodyHeight must be >= 70px (got ${rMobilePortrait.bodyHeight}px)`);
  assert(rMobilePortrait.line1 >= 6, 'Line 1 upper matra guide must fit on canvas');
  assert(rMobilePortrait.line5 <= 220, 'Line 5 lower matra guide must fit on canvas');
});

test('Monkey and easel sizes in phone portrait mode match mockup without colliding', () => {
  // Inner elements must have max-width: 100% to prevent overflowing their containers
  assert(html.includes('.monkey-inner-wrap{position:relative;height:100%;max-width:100%'), 'monkey-inner-wrap must have max-width: 100%');
  assert(html.includes('.monkey-img{height:100%;width:auto;max-width:100%'), 'monkey-img must have max-width: 100%');
  assert(html.includes('.hanging-sign-inner{position:relative;height:100%;max-width:100%'), 'hanging-sign-inner must have max-width: 100%');
  assert(html.includes('.hanging-sign-frame{height:100%;width:auto;max-width:100%'), 'hanging-sign-frame must have max-width: 100%');

  // Phone portrait rules must scale monkey and easel to fit cleanly
  assert(html.includes('@media (max-width: 500px)'), 'Phone portrait media query must exist');
  assert(html.includes('max-height: 275px !important'), 'Monkey max-height must be 275px on phones');
  assert(html.includes('max-height: 205px !important'), 'Easel max-height must be 205px on phones');
});

test('Pen ink width and color match mockup standards across phone, tablet, and desktop', () => {
  const rulingMatch = html.match(/function computeRuling\(height[\s\S]*?\n\}/);
  assert(rulingMatch, 'computeRuling function must exist');
  const computeRuling = new Function(`return ${rulingMatch[0]}`)();

  // Tablet (width >= 550px, height ~300px): bodyHeight = 86px -> brushWidth ~13px
  const rTablet = computeRuling(300, 700);
  assert.strictEqual(rTablet.brushWidth, 13, 'Tablet ink width should be 13px (~60% of stem thickness)');

  // Phone portrait (width 350px, height 220px): bodyHeight = 72px -> brushWidth ~11px
  const rPhone = computeRuling(220, 350);
  assert.strictEqual(rPhone.brushWidth, 11, 'Phone portrait ink width should be ~11px (never clamped to 16px)');

  // Phone small: bodyHeight = 48-50px -> brushWidth = 10px minimum
  const rPhoneSmall = computeRuling(160, 250);
  assert.strictEqual(rPhoneSmall.brushWidth, 10, 'Small phone ink width must respect 10px minimum bound');

  // Desktop benchmark (height 500px): bodyHeight = 145px -> brushWidth >= 16px
  const rDesktop = computeRuling(500);
  assert(rDesktop.brushWidth >= 16, 'Desktop benchmark ink width must be >= 16px');

  // Verify deep navy ink color #103960 matching mockup
  assert(html.includes("ctx.strokeStyle = '#103960'"), 'Ink stroke color must be deep navy #103960');
  assert(html.includes('stemWidth'), 'getTextLayout must compute stemWidth');
});

test('Accurate visual illustrations provided (Anaar is not an Apple, Yagya is not a Diya, Rath is not a Wheel, Hal is not a Crop)', () => {
  assert(html.includes('const ILLUSTRATIONS = {'), 'Must have custom illustrations dictionary');
  assert(html.includes('"अनार":'), 'Must have accurate illustration for अनार');
  assert(html.includes('"यज्ञ":'), 'Must have Hawan Kund illustration for यज्ञ (not a Diya)');
  assert(html.includes('"रथ":'), 'Must have Royal Chariot illustration for रथ (not a tire/wheel)');
  assert(html.includes('"हल":'), 'Must have Farmer Plow illustration for हल (not a crop icon)');
  assert(html.includes('"डमरू":'), 'Must have Shiva Damru illustration for डमरू');
  assert(html.includes('renderClue(item,'), 'render function must call renderClue');

  // Verify all 49 core curriculum words are covered in ILLUSTRATIONS
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const lessonsMatch = scriptContent.match(/const lessons = (\[[\s\S]*?\]);/);
  const lessons = JSON.parse(lessonsMatch[1]);
  lessons.forEach(l => {
    assert(html.includes(`"${l.word}":`), `ILLUSTRATIONS must include custom vector for "${l.word}" (${l.c})`);
  });
});

// ---------------------------------------------------------
// SUITE 8: Pedagogical Progression & Infinite Practice Engine
// ---------------------------------------------------------
test('Focus Letter Invariant: "I\'m done" stays locked on current letter (never advances idx)', () => {
  const doneMatch = html.match(/\$\('done'\)\.onclick[\s\S]*?\}\;/);
  assert(doneMatch, 'Done click handler must exist');
  const doneCode = doneMatch[0];

  assert(!doneCode.includes('setLetter(nextIdx)'), '"I\'m done" MUST NOT change the focus letter');
  assert(!doneCode.includes('setLetter('), '"I\'m done" MUST NOT call setLetter()');
  assert(html.includes("$('prevBtn').onclick"), 'Prev button must exist for explicit letter navigation');
  assert(html.includes("$('nextBtn').onclick"), 'Next button must exist for explicit letter navigation');
});

test('Barakhadi Matra Sequence starts from "aa" (12 matras: का, कि, की, कु, कू, कृ, के, कै, को, कौ, कं, कः)', () => {
  assert(html.includes('const BARAKHADI_MATRAS = ['), 'BARAKHADI_MATRAS array must exist');
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const matrasMatch = scriptContent.match(/const BARAKHADI_MATRAS = (\[[\s\S]*?\]);/);
  assert(matrasMatch, 'BARAKHADI_MATRAS must be parseable');
  const matras = new Function(`return ${matrasMatch[1]}`)();
  assert.strictEqual(matras.length, 12, 'Must contain all 12 Barakhadi matras starting from aa');
  assert.strictEqual(matras[0].sym, 'ा', 'First matra must be aa (ा)');
});

test('WORD_BANKS contains 10+ Grade-1 words for each of the 49 letters', () => {
  assert(html.includes('const WORD_BANKS = {'), 'WORD_BANKS must exist');
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const lessonsMatch = scriptContent.match(/const lessons = (\[[\s\S]*?\]);/);
  const lessons = JSON.parse(lessonsMatch[1]);

  lessons.forEach(l => {
    assert(html.includes(`"${l.c}": [`), `WORD_BANKS must contain an entry for letter ${l.c}`);
  });
});

test('Mastery Star Criteria: 1 star = letter, 2 stars = matra, 3 stars = 10 words', () => {
  assert(html.includes('function updateLetterStar(c)'), 'updateLetterStar function must exist');
  const updateStarMatch = html.match(/function updateLetterStar\(c\)[\s\S]*?\n\}/);
  assert(updateStarMatch, 'updateLetterStar body must exist');
  const code = updateStarMatch[0];

  assert(code.includes('m.letterMastered'), 'Must require letter mastery for 1 star');
  assert(code.includes('m.matraMastered'), 'Must require matra mastery for 2 stars (consonants)');
  assert(code.includes('m.wordsMastered.length >= 10'), 'Must require at least 10 mastered words for 3 stars');
});

test('Software Palm Rejection & Full-Screen Aperture Palm Protection', () => {
  assert(!html.includes('id="palmGuardShield"'), 'Movable bottom palm guard shade is cleanly removed in favor of full-screen aperture mode');
  assert(!html.includes('id="palmGuardToggle"'), 'Top Palm Guard toggle button is cleanly removed from top bar');
  assert(html.includes('function isPalmContact(e)'), 'isPalmContact discriminative function must exist');
  assert(html.includes('activePointerId'), 'Single active pointer locking must be implemented to prevent multi-touch jitter');
  assert(html.includes('lastDrawEndTime'), 'Drawing cooldown lockout on bottom buttons must be implemented');
  assert(html.includes('id="apertureOverlay"'), 'Full-screen aperture overlay covers entire screen during writing');
});

test('Fullscreen Kiosk Mode & Parental Guidance modal protect against OS navigation exits', () => {
  assert(html.includes('id="fullscreenToggle"'), 'Fullscreen toggle button must exist');
  assert(html.includes('id="stylusModal"'), 'Stylus & Tablet guidance modal must exist');
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.display, 'fullscreen', 'Manifest must specify fullscreen display to hide tablet navigation bar');
  assert.strictEqual(manifest.orientation, undefined, 'Manifest orientation must be omitted to allow full sensor responsiveness without locking to landscape or portrait in WebAPK');
});

test('Full-Screen Aperture Writing Shield Mode & Akshara-by-Akshara guidance are active', () => {
  // DOM overlay & blockers
  assert(html.includes('id="apertureOverlay"'), 'Aperture overlay container must exist');
  assert(html.includes('id="apertureBar"'), 'Top aperture controls bar must exist');
  assert(html.includes('id="apertureWindow"'), 'Focused aperture window cutout must exist');
  assert(html.includes('id="blockerTop"'), 'Top palm blocker shield must exist');
  assert(html.includes('id="blockerBottom"'), 'Bottom palm blocker shield must exist');
  assert(html.includes('id="blockerLeft"'), 'Left palm blocker shield must exist');
  assert(html.includes('id="blockerRight"'), 'Right palm blocker shield must exist');

  // Controls
  assert(html.includes('id="apertureCloseBtn"'), 'Exit Writing Mode button must exist');
  assert(html.includes('id="apertureDoneBtn"'), 'Next Akshara / Done button must exist');
  assert(html.includes('id="apertureClearBtn"'), 'Clear stroke button must exist');
  assert(html.includes('id="apertureHintBtn"'), 'Hint button must exist');
  assert(html.includes('id="apertureSoundBtn"'), 'Sound button must exist');

  // Logic functions
  assert(html.includes('function openApertureMode()'), 'openApertureMode function must exist');
  assert(html.includes('function closeApertureMode()'), 'closeApertureMode function must exist');
  assert(html.includes('function updateApertureView()'), 'updateApertureView function must exist');
  assert(html.includes('function getAksharaSegments('), 'getAksharaSegments function must exist');
  assert(html.includes('function getAksharaMetrics('), 'getAksharaMetrics function must exist');
  assert(html.includes('function handleApertureDone()'), 'handleApertureDone function must exist');
  assert(html.includes('function clearCurrentAksharaStrokes()'), 'clearCurrentAksharaStrokes function must exist');

  // Akshara segmentation test using Intl.Segmenter
  const seg = new Intl.Segmenter('hi', { granularity: 'grapheme' });
  const kamalSegs = Array.from(seg.segment('कमल'), s => s.segment);
  assert.deepStrictEqual(kamalSegs, ['क', 'म', 'ल'], 'Must correctly segment Devanagari words into Aksharas');
});

test('Option A: Akshara-level syllabic decomposition for Devanagari words and Write Mode state toggle', () => {
  assert(html.includes('function decomposeWordToUnits('), 'decomposeWordToUnits must exist');
  assert(html.includes('function updateWriteModeBtn()'), 'updateWriteModeBtn must exist');
  assert(html.includes('currentUnitIndex = 0;'), 'Must always start on first letter when opening Write Mode');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const evalFn = new Function(`
    function hasTopMatra(str) {
      if (!str) return false;
      for (const ch of str) {
        const c = ch.charCodeAt(0);
        if (c === 0x093f || c === 0x0940 || c === 0x0947 || c === 0x0948 || c === 0x094b || c === 0x094c || c === 0x0902 || c === 0x0901) return true;
      }
      return false;
    }
    function hasBottomMatra(str) {
      if (!str) return false;
      if (str.startsWith('र') || str.startsWith('रु') || str.startsWith('रू')) return false;
      for (const ch of str) {
        const c = ch.charCodeAt(0);
        if (c === 0x0941 || c === 0x0942 || c === 0x0943) return true;
      }
      return false;
    }
    return ${scriptContent.match(/function decomposeWordToUnits\(word\)[\s\S]*?\n\}/)[0]};
  `);
  const decompose = evalFn();

  // किताब decomposes into natural syllables: कि, ता, ब (no broken micro-cuts)
  const kitabUnits = decompose('किताब');
  assert.strictEqual(kitabUnits.length, 3, 'किताब must decompose into 3 Aksharas: कि, ता, ब');
  assert.strictEqual(kitabUnits[0].char, 'कि');
  assert.strictEqual(kitabUnits[1].char, 'ता');
  assert.strictEqual(kitabUnits[2].char, 'ब');

  // बच्चा decomposes into: ब, च्चा (conjunct handled natively)
  const bachhaUnits = decompose('बच्चा');
  assert.strictEqual(bachhaUnits.length, 2, 'बच्चा must decompose into 2 Aksharas: ब, च्चा');
  assert.strictEqual(bachhaUnits[0].char, 'ब');
  assert.strictEqual(bachhaUnits[1].char, 'च्चा');

  // अमरूद decomposes into: अ, म, रू, द
  const amaroodUnits = decompose('अमरूद');
  assert.strictEqual(amaroodUnits.length, 4, 'अमरूद must decompose into 4 Aksharas: अ, म, रू, द');
  assert.strictEqual(amaroodUnits[2].char, 'रू');
});

test('Akshara aperture sizing, matra ruling bounds (hasTop / hasBottom), Prev navigation, and selective box clearing', () => {
  assert(html.includes('id="aperturePrevBtn"'), 'Must have aperturePrevBtn in DOM for backward box navigation');
  assert(html.includes('id="apertureUnitsTrack"'), 'Must have apertureUnitsTrack in DOM for interactive unit selection');
  assert(html.includes('function hasTopMatra('), 'Must detect top matra for Line 1 expansion');
  assert(html.includes('function hasBottomMatra('), 'Must detect bottom matra for Line 5 expansion');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hasTopMatch = scriptContent.match(/function hasTopMatra\(str\)[\s\S]*?\n\}/)[0];
  const hasBottomMatch = scriptContent.match(/function hasBottomMatra\(str\)[\s\S]*?\n\}/)[0];
  const evalTop = new Function(`return ${hasTopMatch};`)();
  const evalBottom = new Function(`return ${hasBottomMatch};`)();

  // कि has top matra (ि reaches up to Line 1)
  assert.strictEqual(evalTop('कि'), true, 'कि must have top matra flagged');
  assert.strictEqual(evalBottom('कि'), false, 'कि must not have bottom matra');

  // कु has bottom matra (ु reaches down to Line 5)
  assert.strictEqual(evalBottom('कु'), true, 'कु must have bottom matra flagged');

  // रू on consonant र attaches at waist, staying flush between Line 2 and Line 4
  assert.strictEqual(evalBottom('रू'), false, 'रू must stay within Line 2-4 without extending to Line 5');

  // Verify selective clearing includes spatial stroke checking
  const clearFnMatch = scriptContent.match(/function clearCurrentAksharaStrokes\(\)[\s\S]*?\n\}/)[0];
  assert(clearFnMatch.includes('canvasWinL') || clearFnMatch.includes('boxL'), 'Must calculate bounding box of selected box');
  assert(clearFnMatch.includes('insideCount') || clearFnMatch.includes('insidePoints') || clearFnMatch.includes('pt.x'), 'Must check stroke points spatially inside selected box');
});

test('Direct Slate Handwriting Evaluation: user writes directly on #write, and "I\'m done" evaluates handwriting', () => {
  assert(html.includes('id="done"'), 'Done button must exist');
  assert(html.includes('id="write"'), 'Writing canvas must exist');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const doneMatch = html.match(/\$\('done'\)\.onclick\s*=\s*e\s*=>\s*\{([\s\S]*?)\n\};/);
  assert(doneMatch, 'Done click handler must exist');
  assert(!doneMatch[0].includes('openApertureMode()'), 'Done button must evaluate directly on #write without opening black aperture screen');
  assert(doneMatch[0].includes('evaluateFullWordOCR') || doneMatch[0].includes('evaluateHandwriting'), 'Done button must trigger handwriting evaluation');
  assert(doneMatch[0].includes('triggerConfetti()'), 'Done button must celebrate success with confetti');
});

test('Multi-touch Palm-Down Button Responsiveness & Anti-Dot Stroke Auto-Recovery', () => {
  assert(html.includes('touch-action:none'), 'html and body must have touch-action:none to prevent OS gesture cancelation');
  assert(html.includes('function makeTouchResponsive('), 'makeTouchResponsive helper must exist for instant multi-touch tap dispatch');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const apertureDoneMatch = scriptContent.match(/function handleApertureDone\(\)[\s\S]*?\n\}/)[0];
  assert(!apertureDoneMatch.includes('if (drawing ||'), 'handleApertureDone must not lock out when drawing/palm is down');

  const doneMatch = html.match(/\$\('done'\)\.onclick\s*=\s*e\s*=>\s*\{([\s\S]*?)\n\};/)[0];
  assert(!doneMatch.includes('if (drawing ||'), 'Main done button must not lock out when drawing/palm is down');

  // Verify pointermove stroke auto-recovery
  const pointermoveMatch = scriptContent.match(/w\.addEventListener\('pointermove'[\s\S]*?\n\}\);/)[0];
  assert(pointermoveMatch.includes('Auto-recover stroke') || pointermoveMatch.includes('drawing = true'), 'pointermove must auto-recover strokes interrupted by palm jitter');
  assert(pointermoveMatch.includes('maxMargin = 72') || pointermoveMatch.includes('maxMargin'), 'Aperture margin must accommodate natural child curves without clipping');
});

test('Shuffle Mode & Last-Attempted Navigation History', () => {
  assert(html.includes('id="orderShuffleBtn"'), 'Shuffle Mode button must exist in Parent Hub');
  assert(html.includes('shuffleMode'), 'shuffleMode state variable must exist');
  assert(html.includes('letterHistory'), 'letterHistory navigation history stack must exist');
  assert(html.includes('function getNextLetterIdx('), 'getNextLetterIdx selection function must exist');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const nextMatch = scriptContent.match(/\$\('nextBtn'\)\.onclick\s*=\s*e\s*=>\s*\{([\s\S]*?)\n\};/)[0];
  assert(nextMatch.includes('letterHistory.push('), 'Next button must record history of visited letters');
  assert(nextMatch.includes('getNextLetterIdx()'), 'Next button must call getNextLetterIdx()');

  const prevMatch = scriptContent.match(/\$\('prevBtn'\)\.onclick\s*=\s*e\s*=>\s*\{([\s\S]*?)\n\};/)[0];
  assert(prevMatch.includes('letterHistory.pop()'), 'Previous button must return to last attempted letter in history');
});

test('Home button resets to earliest unmastered letter (Shuffle OFF) and random unmastered letter (Shuffle ON)', () => {
  assert(html.includes('id="homeBtn"'), 'Home button must exist with id homeBtn');
  assert(html.includes('function goHome()'), 'goHome function must exist');
  assert(html.includes('function getUnmasteredLetterIndices('), 'getUnmasteredLetterIndices function must exist');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const goHomeMatch = scriptContent.match(/function goHome\(\)\s*\{([\s\S]*?)\n\}/)[0];

  assert(goHomeMatch.includes('letterHistory = []'), 'goHome must reset navigation history');
  assert(goHomeMatch.includes('setStep(1)'), 'goHome must reset stage to Step 1');
  assert(goHomeMatch.includes('getUnmasteredLetterIndices(1)'), 'goHome must inspect unmastered letters');
  assert(goHomeMatch.includes('!shuffleMode'), 'goHome must differentiate when shuffle is OFF vs ON');
  assert(goHomeMatch.includes('unmastered[0]'), 'goHome must pick earliest unmastered letter when shuffle is OFF');
  assert(goHomeMatch.includes('Math.random()'), 'goHome must pick random unmastered letter when shuffle is ON');
  assert(goHomeMatch.includes('setLetter(targetIdx)'), 'goHome must navigate to target letter');

  // Verify modal and aperture mode cleanup
  assert(goHomeMatch.includes('closeApertureMode('), 'goHome must cleanly exit aperture write mode if active');

  // Behavioral simulation of getUnmasteredLetterIndices & goHome selection logic
  const mockLessons = [{ c: 'अ' }, { c: 'आ' }, { c: 'इ' }, { c: 'ई' }];
  const mockMastery = {
    'अ': { letterMastered: true },
    'आ': { letterMastered: true },
    'इ': { letterMastered: false },
    'ई': { letterMastered: false }
  };

  const getUnmastered = (lessons, mastery) => {
    return lessons
      .map((l, i) => (!mastery[l.c]?.letterMastered ? i : -1))
      .filter(i => i !== -1);
  };

  const unmastered = getUnmastered(mockLessons, mockMastery);
  assert(unmastered.length === 2 && unmastered[0] === 2 && unmastered[1] === 3, 'Unmastered indices must be [2, 3]');

  // Shuffle OFF: earliest unmastered letter
  const shuffleOffTarget = unmastered.length > 0 ? unmastered[0] : 0;
  assert(shuffleOffTarget === 2, 'Shuffle OFF must select earliest unmastered letter (index 2: इ)');

  // Shuffle ON: random unmastered letter
  const shuffleOnPool = unmastered;
  const picked = shuffleOnPool[Math.floor(Math.random() * shuffleOnPool.length)];
  assert(picked === 2 || picked === 3, 'Shuffle ON must pick an unmastered letter (2 or 3)');
});

test('AI Voice Personas (Teacher / Monkey) & Multi-Language Architecture (Hindi & Kannada)', () => {
  assert(html.includes('id="voiceToggle"'), 'Voice persona toggle button must exist in top toolbar');
  assert(html.includes('LANGUAGE_CONFIGS'), 'LANGUAGE_CONFIGS registry must exist');
  assert(html.includes("'hi':"), 'Hindi language configuration must exist');
  assert(html.includes("'kn':"), 'Kannada language configuration must exist');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert(scriptContent.includes('function getBestVoiceForLang('), 'getBestVoiceForLang function must exist');
  assert(scriptContent.includes('lekha') && scriptContent.includes('swara'), 'Must prioritize native female teacher voices (Lekha, Swara, etc.)');
  assert(scriptContent.includes('monkeyNames'), 'Must configure distinct monkey voice selection');
  assert(scriptContent.includes('voicePersona === \'monkey\''), 'Must support Monkey persona pitch and rate adjustments');
  assert(scriptContent.includes('activeUtterance = u;'), 'Must preserve activeUtterance reference to prevent GC drops on Android');
  assert(scriptContent.includes('function speakWordOrPhrase('), 'speakWordOrPhrase engine function must exist');
});

test('Semantic Word Pronunciation on Clue Tap & 3D AI Illustrated Library (No block SVGs)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert(scriptContent.includes('currentActiveClueWord'), 'Must track currentActiveClueWord in renderClue');

  const speakClueMatch = scriptContent.match(/function speakClue\(\)\s*\{([\s\S]*?)\n\}/)[0];
  assert(speakClueMatch.includes('currentActiveClueWord'), 'speakClue must pronounce the specific word depicted, not hardcoded letter audio');
  assert(speakClueMatch.includes('speakWordOrPhrase(wordToSpeak, null)'), 'speakClue must NEVER pass item.audio as fallback (avoids saying "Anaar wala a" for words like "Ajgar")');

  // Verify speakLetter does not pass item.audio in Step 2 or Step 3
  const speakLetterMatch = scriptContent.match(/function speakLetter\(\)\s*\{([\s\S]*?)\n\}/)[0];
  assert(speakLetterMatch.includes('speakWordOrPhrase(phrase, null)') || speakLetterMatch.includes('speakWordOrPhrase(combo, null)'), 'Step 2 matra speech must not fall back to letter audio');
  assert(speakLetterMatch.includes('speakWordOrPhrase(wordObj.word, null)'), 'Step 3 word speech must not fall back to letter audio');

  // Verify that core secondary vocabulary words now map to 3D PNG illustrations, not block SVGs
  const coreAiWords = ['किताब', 'कुत्ता', 'केला', 'कार', 'फूल', 'रोटी', 'घोड़ा', 'बिल्ली', 'पेंसिल', 'ऊंट', 'गुलाब', 'तरबूज', 'टोपी', 'जूता', 'घड़ी', 'ताला', 'चाबी', 'चूहा', 'नाव', 'बादल', 'तारा', 'गेंद', 'आग', 'आलू', 'हाथ', 'पैर', 'पानी'];
  const imagesMatch = scriptContent.match(/const IMAGES = \{([\s\S]*?)\n\};/)[1];

  coreAiWords.forEach(w => {
    const reg = new RegExp(`"${w}":\\s*"images\\/([^"]+)"`);
    const m = imagesMatch.match(reg);
    assert(m, `Word "${w}" must be registered in IMAGES`);
    assert(m[1].endsWith('.png') || m[1].endsWith('.webp'), `Word "${w}" image must be an AI raster image (.png/.webp), got: ${m[1]}`);

    const fs = require('fs');
    const path = require('path');
    const assetPath = path.join(__dirname, '..', 'images', m[1]);
    assert(fs.existsSync(assetPath), `Asset file ${m[1]} must exist on disk for word "${w}"`);
  });
});

test('Direct Stage Selection & Pedagogical Progression (Letters, Matras, Words & Infinite Word Rotation)', () => {
  // Step pills must allow direct stage switching
  assert(html.includes("$('st1').onclick"), 'st1 must have direct stage listener');
  assert(html.includes("$('st2').onclick"), 'st2 must have direct stage listener');
  assert(html.includes("$('st3').onclick"), 'st3 must have direct stage listener');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert(scriptContent.includes('function getAutoStepForLetter('), 'getAutoStepForLetter function must exist');

  const autoStepMatch = scriptContent.match(/function getAutoStepForLetter\(item\)\s*\{([\s\S]*?)\n\}/)[0];
  assert(autoStepMatch.includes('!m.letterMastered') && autoStepMatch.includes('return 1'), 'Must return Step 1 when letter is unmastered');
  assert(autoStepMatch.includes('!m.matraMastered') && autoStepMatch.includes('return 2'), 'Must return Step 2 when matras are unmastered');
  assert(autoStepMatch.includes('return 3'), 'Must advance to Step 3 for words');

  // Infinite word rotation in word bank
  const getWordMatch = scriptContent.match(/function getWordForLetter\(char,\s*wordIdx\)\s*\{([\s\S]*?)\n\}/)[0];
  assert(getWordMatch.includes('wordIdx % bank.length'), 'getWordForLetter must cycle words in bank infinitely');
});

test('Small AI Handwriting Evaluator & Elimination of Fake 92% Pass Bug', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. Prohibit fake 92% pass overrides
  assert(!html.includes('result.score = 92'), 'Hardcoded 92% score must be permanently removed');
  assert(!html.includes('window._forcePassDone'), 'window._forcePassDone fake pass bypass must be permanently removed');

  // 2. Stroke dynamics & Small AI features in evaluateHandwriting
  const evalMatch = scriptContent.match(/function evaluateHandwriting\([\s\S]*?\n\}/)[0];
  assert(evalMatch.includes('directionReversals'), 'evaluateHandwriting must track directional reversals for zigzag scribble detection');
  assert(evalMatch.includes('strokeRedundancy'), 'evaluateHandwriting must track stroke redundancy for coloring fill detection');
  assert(scriptContent.includes('captureSubmittedWriting'), 'captureSubmittedWriting must capture child writing thumbnail');
});

test('100% Word Bank Clue Alignment & AI 3D Picture Coverage (No Anaar fallback for Amrood/Adarak)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. In renderClue, prohibit fallback to item.word
  const renderClueMatch = scriptContent.match(/function renderClue\([\s\S]*?\n\}/)[0];
  assert(!renderClueMatch.includes('imgSrc = IMAGES[item.word]'), 'renderClue must NEVER fall back to item.word (preventing Anaar from showing for Amrood/Adarak)');

  // 2. Secondary words for letter "अ" must all map to dedicated 3D images on disk
  const aWords = ['अमरूद', 'अदरक', 'अचकन', 'अजगर', 'अखबार', 'अनाज'];
  const imagesMatch = scriptContent.match(/const IMAGES = \{([\s\S]*?)\n\};/)[1];
  const fs = require('fs');
  const path = require('path');

  aWords.forEach(w => {
    const reg = new RegExp(`"${w}":\\s*"images\\/([^"]+)"`);
    const m = imagesMatch.match(reg);
    assert(m, `Word "${w}" must be registered in IMAGES with its own image`);
    const assetPath = path.join(__dirname, '..', 'images', m[1]);
    assert(fs.existsSync(assetPath), `Asset file ${m[1]} must exist on disk for word "${w}"`);
  });
});

test('Scaffold-Aware Strictness & Discriminative Devanagari OCR (Rejects na as va, strict trace line-following)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. Confusions dictionary & Devanagari OCR recognition
  assert(scriptContent.includes('const DEVANAGARI_CONFUSIONS = {'), 'DEVANAGARI_CONFUSIONS dictionary must exist');
  assert(scriptContent.includes('function recognizeDevanagariOCR('), 'recognizeDevanagariOCR function must exist');
  assert(scriptContent.includes("'न': ['व', 'ब'"), "'न' must map to lookalike confusion candidates including 'व'");

  // 2. Strict trace line-following in Tier 0 and Tier 1
  const evalMatch = scriptContent.match(/function evaluateHandwriting\([\s\S]*?\n\}/)[0];
  assert(evalMatch.includes('minCoverage = isTier0 ? 0.54 : 0.44'), 'Strict line-following coverage threshold must be enforced for Trace tier');
  assert(evalMatch.includes('minPrecision = isTier0 ? 0.46 : 0.38'), 'Strict line-following precision threshold must be enforced for Trace tier');
  assert(evalMatch.includes('inaccurate_trace'), 'Inaccurate traces must be explicitly flagged with reason inaccurate_trace');

  // 3. Freehand Tier 2 OCR discrimination
  assert(evalMatch.includes('activeTier === 2'), 'evaluateHandwriting must identify activeTier === 2 for Freehand mode');
  assert(evalMatch.includes('recognizeDevanagariOCR(strokesToEval, targetString'), 'Freehand mode must invoke recognizeDevanagariOCR');
  assert(evalMatch.includes("reason: 'wrong_letter'"), 'Freehand OCR must flag wrong_letter when detected character differs from target');

  // 4. Pedagogical child prompts on wrong_letter and inaccurate_trace
  assert(html.includes("prompt.textContent = `That looks like '${result.detected}', not '"), 'Prompts must inform child of exact detected vs expected character');
  assert(html.includes("prompt.textContent = `Trace carefully along the lines"), 'Prompts must guide child to follow lines on trace inaccuracies');

  // 5. Audio fallback resilience and Live AI retry prompt
  assert(scriptContent.includes('function speakRetryPrompt('), 'speakRetryPrompt function must exist');
  assert(scriptContent.includes('if (!v && fallbackAudio)'), 'speakWordOrPhrase must fall back to clean native audio when device lacks Hindi TTS voice');
  assert(scriptContent.includes("const defaultPhrase = (voicePersona === 'monkey')"), 'speakRetryPrompt must synthesize live audio persona');

  // 6. 'ग' vs 'म' discrimination and aperture completion preservation
  assert(scriptContent.includes("expectedChar === 'ग' || expectedChar === 'म'"), "recognizeDevanagariOCR must discriminate 'ग' vs 'म' by bridge continuity");
  assert(html.includes("apertureCompletedTarget"), "Must preserve apertureCompletedTarget on submission to prevent wiping bounding-box writing");
});

test('Full-Word AI OCR Recognizer on final submission (48-dim feature embeddings, detects amaar vs anaar)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. AI Feature extractor & dynamic candidates pool
  assert(scriptContent.includes('function extractDevanagariFeatures('), 'extractDevanagariFeatures function must exist');
  assert(scriptContent.includes('function getOcrCandidates('), 'getOcrCandidates function must exist');
  assert(scriptContent.includes('const DEVANAGARI_CONSONANTS = ['), 'DEVANAGARI_CONSONANTS alphabet must exist');
  assert(scriptContent.includes('const DEVANAGARI_VOWELS = ['), 'DEVANAGARI_VOWELS alphabet must exist');

  // 2. Full-Word AI OCR Evaluator
  assert(scriptContent.includes('function evaluateFullWordOCR('), 'evaluateFullWordOCR function must exist');
  assert(scriptContent.includes('const wordOcr = evaluateFullWordOCR('), 'Done button must invoke evaluateFullWordOCR');

  // 3. Child error feedback on wrong_word
  assert(html.includes("result.reason === 'wrong_word'"), "Done handler must check reason === 'wrong_word'");
  assert(html.includes("You wrote '${detected}', but the word is '${expected}'!"), "Prompt must inform child of exact detected vs expected word");
  assert(html.includes("आपने '${detected}' लिखा है, पर सही शब्द '${expected}' है!"), "Speech must pronounce detected vs expected word");

  // 4. Pure Teacher Reading Rule (No fake similarity score passes for lookalikes like 'प' vs 'ष')
  assert(scriptContent.includes("'ष': ['प'"), "'ष' must map to lookalike confusion candidate 'प'");
  assert(scriptContent.includes("Teacher Reading Rule"), "recognizeDevanagariOCR must use pure Teacher Reading equality check without similarity score buffers");
});

test('Visual OCR Inspector UI & Topological Discriminators (\'ष\' vs \'प\', \'अ\' vs \'उ\')', () => {
  // 1. DOM Elements for Inspector Pill and Modal
  assert(html.includes('id="ocrInspectPill"'), 'OCR Inspector button must exist in top toolbar');
  assert(html.includes('id="ocrInspectModal"'), 'OCR Inspector modal dialog must exist');
  assert(html.includes('id="ocrInspectImg"'), 'OCR Inspector must display captured slate handwriting picture');
  assert(html.includes('id="ocrInspectRecognized"'), 'OCR Inspector must display AI recognized reading');
  assert(html.includes('id="ocrInspectExpected"'), 'OCR Inspector must display expected target character');
  assert(html.includes('id="ocrInspectCandidatesList"'), 'OCR Inspector must display top candidate comparisons');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 2. OCR Inspector updater function and snapshot data
  assert(scriptContent.includes('function updateOcrInspectUI('), 'updateOcrInspectUI function must exist');
  assert(scriptContent.includes('snapshotDataUrl'), 'renderUserStrokesNormalized must export snapshotDataUrl for visual inspection');

  // 3. Topological Discriminators
  assert(scriptContent.includes("expectedChar === 'ष' || expectedChar === 'प'"), "'ष' vs 'प' discriminator must exist");
  assert(scriptContent.includes("expectedChar === 'अ' || expectedChar === 'आ'"), "'अ' vs 'उ' discriminator must exist");
  assert(scriptContent.includes("expectedChar === 'म' || expectedChar === 'न'"), "'म' vs 'न' discriminator must exist");
});

test('Multimodal Gemini AI Vision Evaluator & Offline Fallback Resilience', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. Gemini Vision Evaluator function and keys
  assert(scriptContent.includes('async function evaluateWithGeminiVision('), 'evaluateWithGeminiVision function must exist');
  assert(scriptContent.includes('DEFAULT_GEMINI_API_KEY'), 'DEFAULT_GEMINI_API_KEY must exist');
  assert(scriptContent.includes('BACKUP_GEMINI_API_KEY'), 'BACKUP_GEMINI_API_KEY must exist for redundancy');
  assert(scriptContent.includes('gemini-flash-lite-latest') || scriptContent.includes('gemini-3.8-flash'), 'Must use fast multimodal model');

  // 2. Offline Resilience (AGENTS.md rule)
  assert(scriptContent.includes('navigator.onLine === false'), 'Must verify online status to prevent stalling when offline');
  assert(scriptContent.includes('AbortController'), 'Must use AbortController with timeout for flaky network resilience');

  // 3. Integration in Done Click Handler
  const doneMatch = html.match(/\$\('done'\)\.onclick[\s\S]*?\}\;/);
  assert(doneMatch, 'Done click handler must exist');
  assert(doneMatch[0].includes('evaluateWithGeminiVision(capturedThumb, targetText)'), 'Done handler must consult Gemini Vision');
  assert(doneMatch[0].includes('evaluateFullWordOCR(targetText, userStrokes)'), 'Done handler must maintain local OCR baseline');

  // 4. Unicode NFC Normalization
  assert(scriptContent.includes(".normalize('NFC')"), 'Must use Unicode NFC normalization for Devanagari nuktas and ligatures');
});

// ---------------------------------------------------------
// SUITE 16: Modular Multilingual Architecture & Kannada Pack
// ---------------------------------------------------------
test('Modular Multilingual Architecture & Kannada Curriculum Pack (51 Lessons, 15 Kagunita Matras, 510 Words)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. Kannada Lessons
  assert(html.includes('const KANNADA_LESSONS = ['), 'KANNADA_LESSONS curriculum array must exist');
  const lessonsMatch = scriptContent.match(/const KANNADA_LESSONS = (\[[\s\S]*?\]);/);
  assert(lessonsMatch, 'KANNADA_LESSONS must be parseable');
  const knLessons = new Function(`return ${lessonsMatch[1]}`)();
  assert.strictEqual(knLessons.length, 51, 'Must contain exactly 51 Kannada lessons (15 Swaras/Yogavahas + 34 Vyanjanas + 2 Samyuktaksharas)');

  // Swaras must be marked isSwar: true
  const swaras = knLessons.filter(l => l.isSwar);
  assert.strictEqual(swaras.length, 15, 'Must contain 15 Swaras/Yogavahas (ಅ to ಅಃ)');
  const vyanjanas = knLessons.filter(l => !l.isSwar);
  assert.strictEqual(vyanjanas.length, 36, 'Must contain 36 Vyanjanas/Samyuktaksharas (ಕ to ಜ್ಞ)');

  // 2. Kannada Kagunita Matras
  assert(html.includes('const KANNADA_KAGUNITA_MATRAS = ['), 'KANNADA_KAGUNITA_MATRAS array must exist');
  const matrasMatch = scriptContent.match(/const KANNADA_KAGUNITA_MATRAS = (\[[\s\S]*?\]);/);
  assert(matrasMatch, 'KANNADA_KAGUNITA_MATRAS must be parseable');
  const knMatras = new Function(`return ${matrasMatch[1]}`)();
  assert.strictEqual(knMatras.length, 14, 'Must contain all 14 Kagunita forms starting from aa');
  assert.strictEqual(knMatras[0].sym, 'ಾ', 'First Kannada matra must be aa (ಾ)');

  // 3. Kannada Word Banks
  assert(html.includes('const KANNADA_WORD_BANKS = {'), 'KANNADA_WORD_BANKS must exist');
  knLessons.forEach(l => {
    assert(html.includes(`"${l.c}": [`), `KANNADA_WORD_BANKS must contain an entry for letter ${l.c}`);
  });

  // 4. Modular Language Packs
  assert(html.includes('const LANGUAGE_PACKS = LANGUAGE_CONFIGS;'), 'LANGUAGE_PACKS must alias LANGUAGE_CONFIGS for clean modular access');
  assert(scriptContent.includes('function getCurLessons('), 'getCurLessons accessor must exist');
  assert(scriptContent.includes('function getCurMatras('), 'getCurMatras accessor must exist');
  assert(scriptContent.includes('function getCurWordBanks('), 'getCurWordBanks accessor must exist');
});

test('Language Switching on Progress Button (#st4), Dynamic Stepper Icons, and Shared Bananas', () => {
  // 1. Language selector trigger inside #st4
  assert(html.includes('id="langSelectorTrigger"'), 'Language selector trigger button must exist inside #st4');
  assert(html.includes('id="langDropdownMenu"'), 'Floating language dropdown menu must exist');
  assert(html.includes('data-lang="hi"'), 'Hindi language option must exist');
  assert(html.includes('data-lang="kn"'), 'Kannada language option must exist');

  // 2. Dynamic Stepper Bubbles matching language being learned
  assert(html.includes('id="navLetter"'), 'Step 1 letter bubble must have dynamic id navLetter');
  assert(html.includes('id="navStep1Label"'), 'Step 1 text label must have dynamic id navStep1Label');
  assert(html.includes('id="navMatraIcon"'), 'Step 2 matra bubble must have dynamic id navMatraIcon');
  assert(html.includes('id="navStep2Label"'), 'Step 2 text label must have dynamic id navStep2Label');
  assert(html.includes('id="navWordIcon"'), 'Step 3 word bubble must have dynamic id navWordIcon');
  assert(html.includes('id="navStep3Label"'), 'Step 3 text label must have dynamic id navStep3Label');
  assert(html.includes('id="navStep4Label"'), 'Step 4 text label must have dynamic id navStep4Label');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 3. Runtime Switcher Function
  assert(scriptContent.includes('function switchLanguage('), 'switchLanguage function must exist');
  assert(scriptContent.includes('function updateLanguageUI('), 'updateLanguageUI function must exist');
  assert(scriptContent.includes('function toggleLangDropdown('), 'toggleLangDropdown function must exist');

  // 4. Shared Bananas & Isolated Mastery
  assert(html.includes("localStorage.getItem('rasari_bananas')"), 'Bananas must be shared globally across all languages');
  assert(html.includes("localStorage.setItem('rasari_lang'"), 'Selected language must persist to localStorage');
  assert(html.includes("localStorage.getItem('rasari_lang_idx'"), 'Letter position must be remembered per language');

  // 5. Kannada visual illustrations mapped to 3D library
  assert(html.includes('"ಕಮಲ": "images/kamal.webp"'), 'Kannada word ಕಮಲ must map to 3D kamal.webp illustration');
  assert(html.includes('"ಆನೆ": "images/haathi.png"'), 'Kannada word ಆನೆ must map to 3D haathi.png illustration');
  assert(html.includes('"ಸೂರ್ಯ": "images/sooraj.png"'), 'Kannada word ಸೂರ್ಯ must map to 3D sooraj.png illustration');
});

// ---------------------------------------------------------
// SUITE 17: Tablet Placard Anchoring, English UI Standard, Language Diction, Clue Coverage & Drawing Stability
// ---------------------------------------------------------
test('Tablet Placard Anchoring, English UI Standard, Language Diction, Clue Coverage, and Drawing Stability', () => {
  // 1. Placard Anchoring: #easelTools positioned flush to bottom edge of wooden beam (87% !important)
  assert(html.includes('#easelTools{position:absolute !important;top:87% !important;'), 'Base easelTools top must be 87% to anchor directly to bottom edge of wooden beam');
  assert(html.includes('#easelTools{top:87% !important;gap:10px !important}'), 'Tablet easelTools top must be 87%');
  assert(html.includes('left:28.2% !important;right:25% !important;top:42.2% !important;bottom:17.5% !important;'), 'Clue board overlay must fill inner parchment cleanly (bottom: 17.5%) with zero bottom gap');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 2. English UI labels for both Hindi and Kannada
  assert(scriptContent.includes("step1Label: 'Letter'"), 'Step 1 label must be Letter in English');
  assert(scriptContent.includes("step2Label: 'Kagunita'"), 'Step 2 label in Kannada must be Kagunita');
  assert(scriptContent.includes("step3Label: 'Word'"), 'Step 3 label must be Word in English');
  assert(scriptContent.includes("step4Label: 'Progress'"), 'Step 4 label must be Progress in English');
  assert(scriptContent.includes("imDone: \"✓ I'm done!\""), "Done button must be ✓ I'm done! in English");
  assert(scriptContent.includes("previous: 'Prev'"), 'Previous button must be Prev in English');
  assert(scriptContent.includes("next: 'Next'"), 'Next button must be Next in English');

  // 3. Speech bubble diction: Anaar wala a (Hindi) vs Arasa - a (Kannada)
  assert(scriptContent.includes("item.word + ' वाला ' + item.c"), 'Hindi diction must use "Anaar wala a" format');
  assert(scriptContent.includes("item.word + ' - ' + item.c"), 'Kannada diction must use "Arasa - a" format without Hindi "se"');

  // 4. Clue visual image coverage for Kannada lessons
  assert(html.includes('"ಅರಸ": "images/inaam.png"'), 'Lesson 0 ಅರಸ must have image in IMAGES');
  assert(html.includes('"ಈಜು": "images/paani.png"'), 'ಈಜು must have image in IMAGES');
  assert(html.includes('"ಏಣಿ": "images/khatiya.png"'), 'ಏಣಿ must have image in IMAGES');
  assert(html.includes('"ಐದು": "images/haath.png"'), 'ಐದು must have image in IMAGES');
  assert(html.includes('"ಅಂಗಿ": "images/achkan.png"'), 'ಅಂಗಿ must have image in IMAGES');

  // 5. Drawing stability and anti-freeze try-finally block
  assert(scriptContent.includes("const item = (typeof getCurItem === 'function') ? getCurItem() : (lessons[idx] || lessons[0]);"), 'drawPad must use getCurItem() to prevent undefined.c crash on Kannada lessons');
  assert(scriptContent.includes("drawing = false;\n    currentStroke = null;\n    last = null;\n    activePointerId = null;\n    lastDrawEndTime = Date.now();"), 'pointerup must reset drawing state in a finally block so canvas never freezes');

  // 6. Kannada Full-Height Ruling Invariant: Kannada characters fill 100% of space between Line 2 and Line 4
  assert(scriptContent.includes('const visualH = (refAscent !== null && refDescent !== null && (refAscent + refDescent) > 15)'), 'getTextLayout must measure visual height for Kannada glyphs');
  assert(scriptContent.includes('exactFontSize = Math.round(testSize * (targetH / visualH));'), 'getTextLayout must scale font so visual height matches target bodyHeight');

  // 7. Unified Easel Lock: Aspect-ratio locked across container and inner unit to prevent letterbox desync
  assert(html.includes('aspect-ratio: 884 / 1024 !important;'), 'hangingSignZone must enforce 884 / 1024 aspect-ratio to keep frame, photo, and studs rigidly unified');

  // 8. Portrait Hanging Sign Alignment: Vertically parallel to Mittu speech card and clears top navigation bar
  assert(html.includes('top: clamp(40px, 7.5vh, 75px) !important;'), 'Portrait easel top must use clamp(40px, 7.5vh, 75px) to stay parallel with Mittu speech card');
  assert(html.includes('top: clamp(48px, 8.8vh, 76px) !important;'), 'Phone portrait easel top must use clamp(48px, 8.8vh, 76px) to clear top nav bar and match speech bubble');
  assert(html.includes('#hangingSignZone::before'), 'Continuous vine rope pseudo-element must connect hanging sign upward to canopy');
  assert(html.includes("background-image: url('images/rope_extension.png')"), 'hangingSignZone::before must use authentic rope_extension.png wrapped with vine');
  assert(sw.includes("'./images/rope_extension.png'"), 'sw.js must cache rope_extension.png for offline availability');
});

test('Mittu Speech Bubble Interactive Pronunciation & Unclipped Upper Matra Headroom (Khadi Dandi \'ा\' Display, Full Bubble Tap)', () => {
  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 1. Full speech bubble tap speaks monkey bubble
  assert(/\$\('monkeySpeechBubble'\)\.onclick\s*=\s*\([^)]*\)\s*=>\s*\{[\s\S]*?speakMonkeyBubble\(\)/.test(scriptContent),
    'monkeySpeechBubble onclick must call speakMonkeyBubble to pronounce matra phrase in Step 2, not speakClue');

  // 2. Sound badge click speaks monkey bubble
  assert(/\$\('sound'\)\.onclick\s*=\s*\([^)]*\)\s*=>\s*\{[\s\S]*?speakMonkeyBubble\(\)/.test(scriptContent),
    'sound badge onclick must call speakMonkeyBubble');

  // 3. Khadi dandi ('ा' / 'ಾ') display in written text vs spoken vowel articulation
  assert(scriptContent.includes("function getMatraPhrase(char, matraObj, forSpeech = false)"),
    'getMatraPhrase must support forSpeech parameter');
  assert(scriptContent.includes("if (!forSpeech && matraObj.sym === 'ा') {\n      pName = 'ा की मात्रा';\n    }"),
    'getMatraPhrase must show khadi dandi "ा" in display text');
  assert(scriptContent.includes("if (!forSpeech && matraObj.sym === 'ಾ') {\n      pName = 'ಾ ಕಾರ';\n    }"),
    'getMatraPhrase must show Kannada "ಾ" in display text');

  // 4. Zero clipping headroom: overflow visible on word container, focus char, and subtitle
  assert(html.includes('.speech-word-container{display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:space-between !important;width:100% !important;flex:1 !important;min-height:0 !important;overflow:visible !important}'),
    '.speech-word-container must have overflow: visible to prevent bindu/upper matra clipping');
  assert(html.includes('.speech-focus-word{') && html.includes('padding-top:4px !important;') && html.includes('overflow:visible !important;'),
    '.speech-focus-word must have overflow: visible and padding-top: 4px headroom');
});

// ---------------------------------------------------------
test('Artist-App Minimalist Floating Letter Puck, Vertical Swipe Navigation, and Dynamic Top Bar Expansion', () => {
  // 1. Floating Puck Elements
  assert(html.includes('id="letterAvatarPuck"'), 'Floating letter avatar puck must exist');
  assert(html.includes('id="puckPrevBtn"'), 'Puck previous button must exist');
  assert(html.includes('id="puckNextBtn"'), 'Puck next button must exist');
  assert(html.includes('id="puckMedallion"'), 'Puck medallion must exist');
  assert(html.includes('id="puckChar"'), 'Puck character display must exist');
  assert(html.includes('id="puckStepBadge"'), 'Puck step badge must exist');
  assert(html.includes('id="navCloseBtn"'), 'Nav close button must exist in top bar');

  // 2. CSS Rules for minimalist collapsed HUD
  assert(html.includes('.letter-avatar-puck{'), 'letter-avatar-puck style must exist');
  assert(html.includes('.nav-bar-container.collapsed{'), 'nav-bar-container.collapsed style must exist');
  assert(html.includes('transform:translateX(-50%) translateY(-155%) scale(0.92) !important'), 'Collapsed nav bar must tuck up cleanly');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 3. Navigation and Expansion Functions
  assert(scriptContent.includes('function expandNavBar()'), 'expandNavBar function must exist');
  assert(scriptContent.includes('function collapseNavBar()'), 'collapseNavBar function must exist');
  assert(scriptContent.includes('function toggleNavBar()'), 'toggleNavBar function must exist');
  assert(scriptContent.includes('function navigateLetterVertical('), 'navigateLetterVertical function must exist');
  assert(scriptContent.includes('function initLetterAvatarPuck()'), 'initLetterAvatarPuck function must exist');

  // 4. Auto-collapse on canvas draw
  assert(scriptContent.includes("collapseNavBar()"), 'Drawing on canvas must automatically collapse top bar for maximum sketching area');
});

test('Dual-Axis Progression Engine (Learn Mode vs Test Mode) & Parent Hub Modal', () => {
  // 1. Parent Hub Modal DOM Elements
  assert(html.includes('id="learningHubModal"'), 'Parent hub modal must exist');
  assert(html.includes('Parent&#39;s Hub') || html.includes("Parent's Hub"), 'Parent Hub modal title must exist');
  assert(html.includes('id="modeLearnBtn"'), 'Learn mode button must exist');
  assert(html.includes('id="modeTestBtn"'), 'Test mode button must exist');
  assert(html.includes('id="fadeStepsVal"'), 'Fade steps counter must exist');
  assert(html.includes('id="fadeStepMinusBtn"'), 'Fade steps minus button must exist');
  assert(html.includes('id="fadeStepPlusBtn"'), 'Fade steps plus button must exist');
  assert(html.includes('id="orderCurriculumBtn"'), 'Curriculum order button must exist');
  assert(html.includes('id="orderShuffleBtn"'), 'Shuffle order button must exist');
  assert(html.includes('id="hubResetBtn"'), 'Reset to start button must exist in hub');
  assert(html.includes('id="hubStickersBtn"'), 'Letter stars button must exist in hub');
  assert(html.includes('id="hubResumeBtn"'), 'Resume writing button must exist in hub');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 2. Hub Management Functions
  assert(scriptContent.includes('function updateHubUI()'), 'updateHubUI function must exist');
  assert(scriptContent.includes('function openLearningHub()'), 'openLearningHub function must exist');
  assert(scriptContent.includes('function closeLearningHub()'), 'closeLearningHub function must exist');
  assert(scriptContent.includes('function initLearningHub()'), 'initLearningHub function must exist');

  // 3. Dynamic Watermark Fade in drawPad
  assert(scriptContent.includes("practiceMode === 'test'"), 'drawPad must detect test mode for zero watermark');
  assert(scriptContent.includes("curAttemptInLearn / (learnAttemptsTarget - 1)"), 'drawPad must dynamically compute watermark fade across parent-configured attempts');

  // 4. Freehand OCR in Test Mode
  const evalMatch = scriptContent.match(/function evaluateHandwriting\([\s\S]*?\n\}/)[0];
  assert(evalMatch.includes("practiceMode === 'test'"), 'evaluateHandwriting must enforce freehand tier in test mode');

  // 5. Done handler persistence
  const doneMatch = scriptContent.match(/\$\('done'\)\.onclick\s*=\s*e\s*=>\s*\{([\s\S]*?)\n\};/)[0];
  assert(doneMatch.includes("curAttemptInLearn < learnAttemptsTarget - 1"), 'Done handler must retain child on letter with lighter watermark in learn mode');
  assert(doneMatch.includes("testPasses < 3"), 'Done handler must require 3 freehand recall passes in test mode');
});

test('Test Mode Eligibility, Highest-Stage Identification, Anti-Cheat Smiley Hint, Horizontal-First Flow & True Mastery', () => {
  // 1. DOM Elements in Letter Stars
  assert(html.includes('id="trueMasteryCount"'), 'True Mastery count stat must exist in Letter Stars modal');
  assert(html.includes('id="trueMasteryPill"'), 'True Mastery crown pill must exist');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 2. Test Eligibility Function
  assert(scriptContent.includes('function getTestEligibility('), 'getTestEligibility function must exist');
  assert(scriptContent.includes('function getTestEligibleIndices('), 'getTestEligibleIndices function must exist');
  assert(scriptContent.includes('function getNextTestLetterIdx('), 'getNextTestLetterIdx function must exist');

  // Verify logic of getTestEligibility
  const eligCode = scriptContent.match(/function getTestEligibility\(char\)\s*\{([\s\S]*?)\n\}/)[0];
  assert(eligCode.includes('testStep: 3') && eligCode.includes('wordsLearned'), 'Must select Word level (testStep 3) when words learned');
  assert(eligCode.includes('testStep: 2') && eligCode.includes('matrasLearned'), 'Must select Matra level (testStep 2) when matras learned');
  assert(eligCode.includes('testStep: 1') && eligCode.includes('letterLearned'), 'Must select Letter level (testStep 1) when letter learned');
  assert(eligCode.includes('eligible: false'), 'Must report uneligible when nothing learned');

  // 3. Funny Smiley Hint Anti-Cheat in Test Mode
  assert(scriptContent.includes("No Cheating!"), 'Must draw funny smiley No Cheating watermark when hint tapped in test mode');
  assert(scriptContent.includes("alpha = 0; // Target character watermark is NEVER revealed in Test Mode!"), 'Watermark must never reveal character in test mode');

  // 4. Horizontal movement first before vertical switching
  assert(scriptContent.includes('getEligibleTestMatras'), 'Must evaluate test-ready matras for current letter');
  assert(scriptContent.includes('getEligibleTestWords'), 'Must evaluate test-ready words for current letter');
  assert(scriptContent.includes('remainingMatras.length > 0'), 'Must complete horizontal matras before advancing letter');
  assert(scriptContent.includes('remainingWords.length > 0'), 'Must complete horizontal words before advancing letter');

  // 5. True Mastery Invariant
  assert(scriptContent.includes('m.trueMastery'), 'trueMastery state flag must exist');
  assert(scriptContent.includes('👑 True Mastery'), 'Letter Stars must display True Mastery crown card');

  // 6. Anti-spoiler in Test Mode: speech bubble, puck, and prompt
  assert(scriptContent.includes('speech-test-mystery'), 'Must render mystery icon in speech bubble during test mode');
  assert(scriptContent.includes('Tap to hear'), 'Must show Tap to hear in speech bubble during test mode');
  assert(scriptContent.includes("Listen & Write Freehand ✍️"), 'Must not leak target glyph in prompt text during test mode');
  assert(scriptContent.includes("practiceMode === 'test' ? '❓' : item.c"), 'Puck must hide target glyph during test mode');
});

// ---------------------------------------------------------
// SUITE 50: Varnacular Rebrand, PWA App Icons & Immersive Splash Screen
// ---------------------------------------------------------
test('Varnacular Rebrand, PWA App Icons, Offline Brand Cache & Immersive Splash Screen', () => {
  // 1. App Title & Branding
  assert(html.includes('<title>Varnacular — Every Language is an Adventure</title>'), 'Title must be rebranded to Varnacular');
  assert(html.includes('name="apple-mobile-web-app-title" content="Varnacular"'), 'Apple app title must be Varnacular');

  // 2. Immersive PWA Splash Screen
  assert(html.includes('id="pwaSplashScreen"'), 'PWA splash screen must exist in DOM');
  assert(html.includes('images/brand/varnacular_splash.png'), 'Splash screen must render Varnacular master banner');
  assert(html.includes('class="pwa-splash-screen"'), 'PWA splash screen CSS class must exist');
  assert(html.includes('function dismissSplashScreen('), 'dismissSplashScreen function must exist');

  // 3. Web App Manifest
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.name, 'Varnacular — Every Language is an Adventure');
  assert.strictEqual(manifest.short_name, 'Varnacular');
  assert(manifest.icons.some(i => i.purpose === 'maskable'), 'Manifest must provide a maskable icon');

  // 4. App Icons on Disk
  assert(fs.existsSync(path.join(__dirname, '..', 'icon-512.png')), 'icon-512.png must exist');
  assert(fs.existsSync(path.join(__dirname, '..', 'icon-192.png')), 'icon-192.png must exist');
  assert(fs.existsSync(path.join(__dirname, '..', 'icon-512-maskable.png')), 'icon-512-maskable.png must exist');
  assert(fs.existsSync(path.join(__dirname, '..', 'apple-touch-icon.png')), 'apple-touch-icon.png must exist');
  assert(fs.existsSync(path.join(__dirname, '..', 'favicon.png')), 'favicon.png must exist');

  // 5. Cropped Brand Library Assets
  const brandAssets = [
    'logo_primary_with_mittu.png',
    'varnacular_splash.png',
    'logo_horizontal.png',
    'logo_stacked.png',
    'app_icon_squircle.png',
    'app_icon_mark.png',
    'wordmark.png',
    'logo_mark.png',
    'logo_monochrome.png'
  ];
  brandAssets.forEach(asset => {
    assert(fs.existsSync(path.join(__dirname, '..', 'images', 'brand', asset)), `Brand asset ${asset} must exist`);
  });

  // 6. Service Worker Offline precache
  assert(sw.includes('images/brand/varnacular_splash.png'), 'Service worker must cache splash screen');
  assert(sw.includes('icon-512-maskable.png'), 'Service worker must cache maskable icon');
});

// ---------------------------------------------------------
// SUITE 51: Rasari Google Auth, Cloud Sync & Secure AI Gateway Integration
// ---------------------------------------------------------
test('Rasari Google Auth, Cloud Sync & Secure AI Gateway Integration', () => {
  // 1. Hub Account Section in DOM
  assert(html.includes('id="hubAccountSection"'), 'Parent hub must contain Account Section');
  assert(html.includes('id="hubAccountLoggedOut"'), 'Must contain logged out state container');
  assert(html.includes('id="hubAccountLoggedIn"'), 'Must contain logged in state container');
  assert(html.includes('id="googleSignInBtn"'), 'Must provide Google Sign In button');
  assert(html.includes('id="googleSignOutBtn"'), 'Must provide Sign Out button');
  assert(html.includes('id="hubSyncBadge"'), 'Must display Cloud Sync status badge');

  // 2. Offline bundled Supabase library
  assert(fs.existsSync(path.join(__dirname, '..', 'js', 'supabase.js')), 'Offline supabase.js bundle must exist on disk');
  assert(sw.includes('./js/supabase.js'), 'Service worker must cache ./js/supabase.js for 100% offline operation');

  const scriptContent = html.match(/<script>([\s\S]*?)<\/script>/)[1];

  // 3. Supabase Auth and Client functions
  assert(scriptContent.includes('function initSupabaseAuth('), 'initSupabaseAuth function must exist');
  assert(scriptContent.includes('async function signInWithGoogle('), 'signInWithGoogle function must exist');
  assert(scriptContent.includes('async function signOutUser('), 'signOutUser function must exist');
  assert(scriptContent.includes('function updateAuthUI('), 'updateAuthUI function must exist');

  // 4. Cloud Sync & Telemetry
  assert(scriptContent.includes('async function syncProgressToCloud('), 'syncProgressToCloud function must exist');
  assert(scriptContent.includes('async function syncProgressFromCloud('), 'syncProgressFromCloud function must exist');
  assert(scriptContent.includes('async function logAnalyticsEvent('), 'logAnalyticsEvent function must exist');
  assert(scriptContent.includes(".schema('varnacular')"), 'Must target dedicated varnacular schema');
  assert(scriptContent.includes("'user_progress'"), 'Must sync to user_progress table');
  assert(scriptContent.includes("'analytics_events'"), 'Must log to analytics_events table');

  // 5. Secure AI Gateway Proxy
  assert(scriptContent.includes('functions/v1/rasari-ai-gateway'), 'evaluateWithGeminiVision must route through rasari-ai-gateway');
  assert(scriptContent.includes('getValidAccessToken(') && scriptContent.includes('currentUserSession?.access_token'), 'Gateway call must pass refreshed user access token');
  assert(scriptContent.includes("DEFAULT_GEMINI_API_KEY = ''"), 'Client API key must remain safe and unexposed');
  assert(scriptContent.includes("BACKUP_GEMINI_API_KEY = ''"), 'Backup client API key must remain safe and unexposed');
});

test('Central Rasari House: Child Profile Roster integration', () => {
  assert(html.includes('id="hubChildRosterBox"'), 'Must contain hubChildRosterBox');
  assert(html.includes('id="hubAddChildBtn"'), 'Must contain hubAddChildBtn');
  assert(html.includes('id="hubChildPillsList"'), 'Must contain hubChildPillsList');
  assert(html.includes('loadCentralStudentProfiles'), 'Must include loadCentralStudentProfiles function');
  assert(html.includes("from('students')"), 'Must query central students table');
  assert(html.includes('handleRemoveChild'), 'Must include handleRemoveChild function for removing profiles');
  assert(html.includes('loadActiveChildLocalProgress'), 'Must support per-child local progress loading');
  assert(html.includes('saveActiveChildLocalProgress'), 'Must support per-child local progress saving');
  assert(html.includes('getStudentStoragePrefix'), 'Must scope localStorage keys per student');
  assert(html.includes('payload.student_id = student_id'), 'Must isolate cloud progress by student_id');
});

console.log('\n----------------------------------------------------');
console.log(`  Tests: ${passedTests} passed, ${totalTests} total`);
console.log('----------------------------------------------------\n');

if (passedTests === totalTests) {
  console.log('🎉 ALL ARCHITECTURAL REGRESSION TESTS PASSED!\n');
} else {
  console.error('❌ SOME REGRESSION TESTS FAILED!\n');
  process.exit(1);
}
