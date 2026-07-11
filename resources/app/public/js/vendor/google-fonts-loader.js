/**
 * Simple Google Fonts Loader
 * Loads fonts dynamically from Google Fonts CSS2 API
 */
var GoogleFontsLoader = (function() {
  var _loaded = {};
  var _loading = {};

  var FONT_CATEGORIES = {
    'Sans-Serif': [
      'Inter', 'Roboto', 'Open Sans', 'Poppins', 'Montserrat',
      'Lato', 'Nunito', 'Raleway', 'Work Sans', 'Quicksand',
      'Nunito Sans', 'Rubik', 'Outfit', 'DM Sans', 'Manrope'
    ],
    'Serif': [
      'Playfair Display', 'Merriweather', 'Lora', 'PT Serif',
      'Crimson Text', 'EB Garamond', 'Bitter', 'Libre Baskerville',
      'Source Serif 4', 'Cormorant Garamond'
    ],
    'Display': [
      'Pacifico', 'Lobster', 'Sacramento', 'Dancing Script',
      'Great Vibes', 'Satisfy', 'Cookie', 'Alex Brush',
      'Comfortaa', 'Righteous'
    ],
    'Monospace': [
      'Fira Code', 'JetBrains Mono', 'Source Code Pro',
      'Roboto Mono', 'IBM Plex Mono'
    ]
  };

  var SYSTEM_FONTS = [
    'Arial', 'Times New Roman', 'Courier New', 'Georgia',
    'Verdana', 'Helvetica', 'Trebuchet MS', 'Palatino'
  ];

  function loadFont(family, weights) {
    if (_loaded[family] || _loading[family]) return;
    _loading[family] = true;
    weights = weights || '400;700';
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(family).replace(/%20/g, '+') +
      ':wght@' + weights + '&display=swap';
    link.onload = function() { _loaded[family] = true; _loading[family] = false; };
    link.onerror = function() { _loading[family] = false; };
    document.head.appendChild(link);
  }

  function loadFonts(families) {
    if (!families || !families.length) return;
    var batch = families.filter(function(f) { return !_loaded[f] && !_loading[f]; });
    if (!batch.length) return;
    var url = 'https://fonts.googleapis.com/css2?display=swap' +
      batch.map(function(f) { return '&family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':wght@400;700'; }).join('');
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.onload = function() {
      batch.forEach(function(f) { _loaded[f] = true; });
    };
    document.head.appendChild(link);
  }

  function isLoaded(family) { return !!_loaded[family]; }

  function getAllFonts() {
    var all = SYSTEM_FONTS.slice();
    Object.keys(FONT_CATEGORIES).forEach(function(cat) {
      FONT_CATEGORIES[cat].forEach(function(f) {
        if (all.indexOf(f) < 0) all.push(f);
      });
    });
    return all;
  }

  function getCategories() { return FONT_CATEGORIES; }
  function getSystemFonts() { return SYSTEM_FONTS; }

  return {
    loadFont: loadFont,
    loadFonts: loadFonts,
    isLoaded: isLoaded,
    getAllFonts: getAllFonts,
    getCategories: getCategories,
    getSystemFonts: getSystemFonts
  };
})();
