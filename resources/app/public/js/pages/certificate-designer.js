var CertDesigner = (function() {

  // ═══ CONSTANTS ═══
  var PAPER_SIZES = Object.freeze({
    A2: { w: 420, h: 594 }, A3: { w: 297, h: 420 }, A4: { w: 210, h: 297 },
    F4: { w: 240, h: 340 }, F3: { w: 330, h: 480 }, F2: { w: 380, h: 530 },
    Custom: { w: 210, h: 297 }
  });

  var BUILT_IN_TEMPLATES = Object.freeze([
    Object.freeze({ id: 'formal_blue', name: 'Formal Biru', bg: '#ffffff', border: 'blue' }),
    Object.freeze({ id: 'formal_gold', name: 'Formal Emas', bg: '#fffdf5', border: 'gold' }),
    Object.freeze({ id: 'modern_green', name: 'Modern Hijau', bg: '#f0fdf4', border: 'green' }),
    Object.freeze({ id: 'warm_orange', name: 'Hangat Oranye', bg: 'linear-gradient(135deg,#fff7ed,#ffffff)', border: 'orange' }),
    Object.freeze({ id: 'minimalist', name: 'Minimalis', bg: '#ffffff', border: 'none' })
  ]);

  var DEFAULT_FIELDS = Object.freeze([
    Object.freeze({ id: 'nomor_surat', label: 'Nomor Surat', type: 'text', x: 70, y: 5, fontSize: 10, fontWeight: 'normal', color: '#555555', align: 'right', placeholder: '', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 0 }),
    Object.freeze({ id: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', x: 25, y: 14, fontSize: 18, fontWeight: 'bold', color: '#1e293b', align: 'center', placeholder: '', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 1 }),
    Object.freeze({ id: 'alamat_sekolah', label: 'Alamat Sekolah', type: 'text', x: 25, y: 20, fontSize: 10, fontWeight: 'normal', color: '#555555', align: 'center', placeholder: '', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 2 }),
    Object.freeze({ id: 'judul', label: 'Judul Sertifikat', type: 'text', x: 25, y: 30, fontSize: 22, fontWeight: 'bold', color: '#1e293b', align: 'center', placeholder: 'SERTIFIKAT PENGHARGAAN', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 3 }),
    Object.freeze({ id: 'deskripsi', label: 'Deskripsi', type: 'text', x: 15, y: 42, fontSize: 11, fontWeight: 'normal', color: '#333333', align: 'center', placeholder: 'Dengan ini menerangkan bahwa', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 4 }),
    Object.freeze({ id: 'nama_siswa', label: 'Nama Siswa', type: 'text', x: 25, y: 50, fontSize: 20, fontWeight: 'bold', color: '#1e293b', align: 'center', placeholder: 'Nama Siswa', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 5 }),
    Object.freeze({ id: 'kelas', label: 'Kelas', type: 'text', x: 25, y: 57, fontSize: 11, fontWeight: 'normal', color: '#555555', align: 'center', placeholder: 'Kelas', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 6 }),
    Object.freeze({ id: 'prestasi', label: 'Prestasi', type: 'text', x: 15, y: 64, fontSize: 12, fontWeight: 'bold', color: '#dc2626', align: 'center', placeholder: '...', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 7 }),
    Object.freeze({ id: 'tanggal', label: 'Tanggal', type: 'text', x: 5, y: 82, fontSize: 10, fontWeight: 'normal', color: '#333333', align: 'left', placeholder: '', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 8 }),
    Object.freeze({ id: 'ttd_guru', label: 'TTD Guru', type: 'text', x: 10, y: 76, fontSize: 10, fontWeight: 'normal', color: '#333333', align: 'center', placeholder: 'Wali Kelas', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 9 }),
    Object.freeze({ id: 'nama_guru', label: 'Nama Guru', type: 'text', x: 10, y: 86, fontSize: 10, fontWeight: 'normal', color: '#333333', align: 'center', placeholder: '( __________________ )', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 10 }),
    Object.freeze({ id: 'ttd_kasek', label: 'TTD Kepsek', type: 'text', x: 60, y: 76, fontSize: 10, fontWeight: 'normal', color: '#333333', align: 'center', placeholder: 'Kepala Sekolah', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 11 }),
    Object.freeze({ id: 'nama_kasek', label: 'Nama Kepsek', type: 'text', x: 60, y: 86, fontSize: 10, fontWeight: 'normal', color: '#333333', align: 'center', placeholder: '( __________________ )', fontFamily: 'Inter', opacity: 1, rotation: 0, visible: true, locked: false, zIndex: 12 })
  ]);

  var COLOR_PRESETS = ['#000000','#ffffff','#1e293b','#334155','#64748b','#dc2626','#ea580c','#d97706','#16a34a','#2563eb','#7c3aed','#db2777'];

  // ═══ STATE ═══
  var _fields = [];
  var _selectedFieldIdx = null;
  var _template = BUILT_IN_TEMPLATES[0];
  var _paperSize = 'A4';
  var _customW = 210, _customH = 297;
  var _bgColor = '#ffffff';
  var _borderStyle = 'blue';
  var _layout = {
    marginTop: 15, marginRight: 15, marginBottom: 15, marginLeft: 15,
    orientation: 'portrait', showGrid: false, gridSize: 5,
    snapToGrid: true, showRulers: true, zoom: 100
  };
  var _canvasW = 500, _canvasH = 700, _scale = 1;
  var _dragging = null, _offsetX = 0, _offsetY = 0;
  var _undoStack = [], _redoStack = [];
  var _onSave = null;
  var _canvasClickHandler = null;
  var _keyHandler = null;

  // ═══ HELPERS ═══
  function getPaperMm() {
    if (_paperSize === 'Custom') return { w: _customW, h: _customH };
    return PAPER_SIZES[_paperSize] || PAPER_SIZES.A4;
  }

  function _extractHex(color) {
    if (!color) return '#ffffff';
    if (color.charAt(0) === '#') return color.length >= 7 ? color.substring(0, 7) : '#ffffff';
    return '#ffffff';
  }

  function _snapVal(val) {
    if (!_layout.snapToGrid) return Math.round(val * 10) / 10;
    var g = _layout.gridSize;
    return Math.round(val / g) * g;
  }

  function _pushUndo() {
    _undoStack.push(JSON.stringify(_fields));
    if (_undoStack.length > 50) _undoStack.shift();
    _redoStack = [];
  }

  function _maxZIndex() {
    var max = 0;
    _fields.forEach(function(f) { if ((f.zIndex || 0) > max) max = f.zIndex || 0; });
    return max;
  }

  // ═══ INIT ═══
  function init(opts) {
    _cleanupDocListeners();
    opts = opts || {};
    _fields = opts.fields && opts.fields.length
      ? JSON.parse(JSON.stringify(opts.fields))
      : JSON.parse(JSON.stringify(DEFAULT_FIELDS));
    _template = opts.template || BUILT_IN_TEMPLATES[0];
    _paperSize = opts.paperSize || 'A4';
    _customW = opts.customW || 210;
    _customH = opts.customH || 297;
    _bgColor = _template.bg || '#ffffff';
    _borderStyle = _template.border || 'blue';
    _layout = opts.layout || _layout;
    _onSave = opts.onSave || null;
    _selectedFieldIdx = null;
    _dragging = null;
    _undoStack = [];
    _redoStack = [];
    _recalcCanvas();
  }

  function _recalcCanvas() {
    var pm = getPaperMm();
    var maxW = Math.min(window.innerWidth - 580, 700);
    if (maxW < 200) maxW = 200;
    _scale = (maxW * _layout.zoom / 100) / pm.w;
    _canvasW = Math.round(pm.w * _scale);
    _canvasH = Math.round(pm.h * _scale);
  }

  // ═══ MAIN RENDER ═══
  function renderDesigner(c) {
    _recalcCanvas();
    c.innerHTML =
      '<div class="cert-designer">' +
        _renderTopToolbar() +
        '<div class="cert-body">' +
          _renderLeftPanel() +
          _renderCanvasArea() +
          _renderRightPanel() +
        '</div>' +
        _renderStatusBar() +
      '</div>';
    _bindAllEvents();
  }

  // ═══ TOP TOOLBAR ═══
  function _renderTopToolbar() {
    return '<div class="cert-toolbar">' +
      '<div class="cert-toolbar-group">' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.undo()" title="Undo (Ctrl+Z)"><i class="bx bx-undo"></i></button>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.redo()" title="Redo (Ctrl+Y)"><i class="bx bx-redo"></i></button>' +
        '<div class="cert-toolbar-divider"></div>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.autoLayout()" title="Auto Atur"><i class="bx bx-magic"></i></button>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.distributeFields(\'vertical\')" title="Distribute Vertical"><i class="bx bx-sort-a-z"></i></button>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.distributeFields(\'horizontal\')" title="Distribute Horizontal"><i class="bx bx-sort-z-a"></i></button>' +
      '</div>' +
      '<div class="cert-toolbar-group">' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.zoomOut()" title="Zoom Out"><i class="bx bx-minus"></i></button>' +
        '<span class="zoom-display" id="certZoomDisplay">' + _layout.zoom + '%</span>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.zoomIn()" title="Zoom In"><i class="bx bx-plus"></i></button>' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.zoomFit()" title="Fit to Screen"><i class="bx bx-fit-screen"></i></button>' +
      '</div>' +
      '<div class="cert-toolbar-group">' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.resetFields()"><i class="bx bx-reset"></i> Reset</button>' +
        '<button class="btn btn-sm btn-primary" onclick="CertDesigner.save()"><i class="bx bx-check"></i> Simpan</button>' +
      '</div>' +
    '</div>';
  }

  // ═══ LEFT PANEL ═══
  function _renderLeftPanel() {
    return '<div class="cert-left-panel">' +
      '<div class="cert-panel-section">' +
        '<div class="cert-panel-header"><i class="bx bx-category"></i> Elements</div>' +
        '<div class="cert-elements-grid">' +
          '<div class="cert-element-btn" onclick="CertDesigner.addTextField()"><i class="bx bx-text"></i>Teks</div>' +
          '<div class="cert-element-btn" onclick="document.getElementById(\'certImageUpload\').click()"><i class="bx bx-image"></i>Gambar</div>' +
        '</div>' +
        '<input type="file" id="certImageUpload" accept="image/*" style="display:none" onchange="CertDesigner.handleImageUpload(event)">' +
      '</div>' +
      '<div class="cert-panel-section" style="flex:1;display:flex;flex-direction:column;overflow:hidden">' +
        '<div class="cert-panel-header"><i class="bx bx-layer"></i> Layers</div>' +
        '<div class="cert-layers-list" id="certLayersList">' +
          _renderLayersList() +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function _renderLayersList() {
    if (!_fields.length) {
      return '<div class="cert-layer-empty"><i class="bx bx-layer"></i>Belum ada field</div>';
    }
    var sorted = _fields.map(function(f, i) { return { field: f, idx: i }; })
      .sort(function(a, b) { return (b.field.zIndex || 0) - (a.field.zIndex || 0); });
    return sorted.map(function(item) {
      var f = item.field, i = item.idx;
      var sel = _selectedFieldIdx === i;
      var icon = f.type === 'image' ? 'bx-image' : 'bx-text';
      var vis = f.visible !== false ? 'bx-show' : 'bx-hide';
      var lock = f.locked ? 'bx-lock' : 'bx-lock-open';
      return '<div class="cert-layer-item' + (sel ? ' selected' : '') + '" onclick="CertDesigner.selectField(' + i + ')">' +
        '<button class="cert-layer-btn' + (f.visible === false ? '' : ' active') + '" onclick="event.stopPropagation();CertDesigner.toggleVisibility(' + i + ')" title="Visibility"><i class="bx ' + vis + '"></i></button>' +
        '<button class="cert-layer-btn' + (f.locked ? ' locked' : '') + '" onclick="event.stopPropagation();CertDesigner.toggleLock(' + i + ')" title="Lock"><i class="bx ' + lock + '"></i></button>' +
        '<i class="bx ' + icon + ' cert-layer-icon"></i>' +
        '<span class="cert-layer-name">' + escHtml(f.label) + '</span>' +
        '<button class="cert-layer-btn" onclick="event.stopPropagation();CertDesigner.moveLayerUp(' + i + ')" title="Naik"><i class="bx bx-up-arrow-alt"></i></button>' +
        '<button class="cert-layer-btn" onclick="event.stopPropagation();CertDesigner.moveLayerDown(' + i + ')" title="Turun"><i class="bx bx-down-arrow-alt"></i></button>' +
        '<button class="cert-layer-btn" onclick="event.stopPropagation();CertDesigner.duplicateField(' + i + ')" title="Duplikat"><i class="bx bx-copy"></i></button>' +
      '</div>';
    }).join('');
  }

  // ═══ CANVAS AREA ═══
  function _renderCanvasArea() {
    var pm = getPaperMm();
    var rulersHtml = _layout.showRulers ? _renderRulers() : '';
    return '<div class="cert-canvas-area">' +
      rulersHtml +
      '<div class="cert-canvas-scroll" id="certCanvasScroll">' +
        '<div class="cert-canvas" id="certCanvas" style="width:' + _canvasW + 'px;height:' + _canvasH + 'px;background:' + _bgColor + '">' +
          _renderMarginGuides() +
          (_layout.showGrid ? _renderGridOverlay() : '') +
          '<div id="certCanvasGuides" class="cert-canvas-guides"></div>' +
          _renderCanvasFields() +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function _renderRulers() {
    var pm = getPaperMm();
    var hTicks = '';
    var vTicks = '';
    var step = pm.w > 300 ? 50 : 20;
    for (var x = 0; x <= pm.w; x += step) {
      var px = Math.round(x * _scale);
      hTicks += '<div class="cert-ruler-tick" style="left:' + px + 'px;bottom:2px">' + x + '</div>' +
        '<div class="cert-ruler-tick-major" style="left:' + px + 'px;bottom:0;height:8px"></div>';
    }
    for (var y = 0; y <= pm.h; y += step) {
      var py = Math.round(y * _scale);
      vTicks += '<div class="cert-ruler-tick" style="top:' + py + 'px;left:2px;writing-mode:vertical-rl">' + y + '</div>' +
        '<div class="cert-ruler-tick-major" style="top:' + py + 'px;right:0;width:8px;height:1px"></div>';
    }
    return '<div class="cert-rulers-wrap">' +
      '<div class="cert-ruler-v" id="certRulerV" style="height:' + _canvasH + 'px">' + vTicks + '</div>' +
      '<div class="cert-ruler-h" id="certRulerH" style="width:' + _canvasW + 'px">' + hTicks + '</div>' +
    '</div>';
  }

  function _renderMarginGuides() {
    var ml = _layout.marginLeft / 100 * _canvasW;
    var mt = _layout.marginTop / 100 * _canvasH;
    var mr = _layout.marginRight / 100 * _canvasW;
    var mb = _layout.marginBottom / 100 * _canvasH;
    return '<div class="cert-canvas-margin" style="left:' + ml + 'px;top:' + mt + 'px;right:' + mr + 'px;bottom:' + mb + 'px"></div>';
  }

  function _renderGridOverlay() {
    var g = _layout.gridSize;
    var lines = '';
    for (var x = g; x < 100; x += g) {
      var px = Math.round(x / 100 * _canvasW);
      lines += '<div style="position:absolute;left:' + px + 'px;top:0;bottom:0;width:1px;background:rgba(148,163,184,0.2)"></div>';
    }
    for (var y = g; y < 100; y += g) {
      var py = Math.round(y / 100 * _canvasH);
      lines += '<div style="position:absolute;top:' + py + 'px;left:0;right:0;height:1px;background:rgba(148,163,184,0.2)"></div>';
    }
    return '<div class="cert-canvas-grid">' + lines + '</div>';
  }

  function _renderCanvasFields() {
    return _fields
      .filter(function(f) { return f.visible !== false; })
      .sort(function(a, b) { return (a.zIndex || 0) - (b.zIndex || 0); })
      .map(function(f) {
        var i = _fields.indexOf(f);
        if (f.type === 'image') return _renderImageField(f, i);
        return _renderTextField(f, i);
      }).join('');
  }

  function _renderTextField(f, i) {
    var left = Math.round(f.x / 100 * _canvasW);
    var top = Math.round(f.y / 100 * _canvasH);
    var displayText = f.placeholder || f.label;
    var ta = f.align === 'center' ? 'center' : f.align === 'right' ? 'right' : 'left';
    var sel = _selectedFieldIdx === i;
    var bdr = sel ? '2px solid #2563eb' : '1px dashed rgba(37,99,235,0.3)';
    var bgc = sel ? 'rgba(37,99,235,0.08)' : 'transparent';
    var locked = f.locked ? ' locked' : '';
    return '<div class="cert-field' + (sel ? ' selected' : '') + locked + '" data-idx="' + i +
      '" style="position:absolute;left:' + left + 'px;top:' + top + 'px;' +
      'font-size:' + Math.round(f.fontSize * _scale * 0.7) + 'px;' +
      'font-weight:' + f.fontWeight + ';font-family:' + (f.fontFamily || 'Inter') + ',sans-serif;' +
      'color:' + f.color + ';text-align:' + ta + ';' +
      'opacity:' + (f.opacity != null ? f.opacity : 1) + ';' +
      'transform:rotate(' + (f.rotation || 0) + 'deg);' +
      'border:' + bdr + ';background:' + bgc + ';' +
      'min-width:40px" title="' + escHtml(f.label) + '">' +
      escHtml(displayText) + '</div>';
  }

  function _renderImageField(f, i) {
    var left = Math.round(f.x / 100 * _canvasW);
    var top = Math.round(f.y / 100 * _canvasH);
    var w = Math.round((f.width || 30) / 100 * _canvasW);
    var h = Math.round((f.height || 20) / 100 * _canvasH);
    var sel = _selectedFieldIdx === i;
    var bdr = sel ? '2px solid #2563eb' : '1px dashed rgba(37,99,235,0.3)';
    var locked = f.locked ? ' locked' : '';
    return '<div class="cert-field-image' + (sel ? ' selected' : '') + locked + '" data-idx="' + i +
      '" style="position:absolute;left:' + left + 'px;top:' + top + 'px;' +
      'width:' + w + 'px;height:' + h + 'px;' +
      'opacity:' + (f.opacity != null ? f.opacity : 1) + ';' +
      'transform:rotate(' + (f.rotation || 0) + 'deg);' +
      'border:' + bdr + (f.locked ? 'cursor:default' : '') + '">' +
      '<img src="' + escHtml(f.src || '') + '" style="object-fit:' + (f.objectFit || 'contain') + '">' +
      (sel ? '<div class="resize-handle se" data-idx="' + i + '"></div>' : '') +
    '</div>';
  }

  // ═══ RIGHT PANEL ═══
  function _renderRightPanelContent() {
    if (_selectedFieldIdx === null || _selectedFieldIdx >= _fields.length) {
      return _renderLayoutProps() +
        _renderTemplateProps() +
        '<div class="cert-props-no-select"><i class="bx bx-pointer"></i>Klik field di canvas untuk mengatur properti</div>';
    }
    var f = _fields[_selectedFieldIdx];
    var fieldProps = f.type === 'image' ? _renderImageProps(f) : _renderTextProps(f);
    return _renderLayoutProps() + _renderTemplateProps() + fieldProps;
  }

  function _renderRightPanel() {
    return '<div class="cert-right-panel">' + _renderRightPanelContent() + '</div>';
  }

  function _renderLayoutProps() {
    return '<div class="cert-props-section">' +
      '<div class="cert-props-label"><i class="bx bx-diamond"></i> Tata Letak</div>' +
      '<div class="cert-props-row"><label>Ukuran</label>' +
        '<select id="certPropPaper" onchange="CertDesigner.changePaper(this.value)">' +
        Object.keys(PAPER_SIZES).map(function(k) {
          return '<option value="' + k + '"' + (_paperSize === k ? ' selected' : '') + '>' + k + '</option>';
        }).join('') + '</select></div>' +
      '<div class="cert-props-row" id="certPropCustomRow" style="' + (_paperSize === 'Custom' ? '' : 'display:none') + '">' +
        '<label>Custom</label>' +
        '<input id="certPropCustomW" type="number" value="' + _customW + '" onchange="CertDesigner.updateCustom()" style="width:60px"> × ' +
        '<input id="certPropCustomH" type="number" value="' + _customH + '" onchange="CertDesigner.updateCustom()" style="width:60px"> mm</div>' +
      '<div class="cert-props-row"><label>Orientasi</label>' +
        '<div class="cert-props-btn-group">' +
          '<button' + (_layout.orientation === 'portrait' ? ' class="active"' : '') + ' onclick="CertDesigner.setOrientation(\'portrait\')"><i class="bx bx-portrait"></i></button>' +
          '<button' + (_layout.orientation === 'landscape' ? ' class="active"' : '') + ' onclick="CertDesigner.setOrientation(\'landscape\')"><i class="bx bx-landscape"></i></button>' +
        '</div></div>' +
      '<div class="cert-props-row"><label>Margin</label>' +
        '<input type="number" value="' + _layout.marginTop + '" onchange="CertDesigner.setMargin(\'top\',this.value)" style="width:40px" title="Atas"> × ' +
        '<input type="number" value="' + _layout.marginRight + '" onchange="CertDesigner.setMargin(\'right\',this.value)" style="width:40px" title="Kanan"> × ' +
        '<input type="number" value="' + _layout.marginBottom + '" onchange="CertDesigner.setMargin(\'bottom\',this.value)" style="width:40px" title="Bawah"> × ' +
        '<input type="number" value="' + _layout.marginLeft + '" onchange="CertDesigner.setMargin(\'left\',this.value)" style="width:40px" title="Kiri"> mm</div>' +
      '<div class="cert-props-row"><label>Grid</label>' +
        '<div class="cert-props-btn-group">' +
          '<button' + (_layout.showGrid ? ' class="active"' : '') + ' onclick="CertDesigner.toggleGrid()"><i class="bx bx-grid"></i></button>' +
          '<button' + (_layout.snapToGrid ? ' class="active"' : '') + ' onclick="CertDesigner.toggleSnap()"><i class="bx bx-magnet"></i></button>' +
        '</div></div>' +
    '</div>';
  }

  function _renderTemplateProps() {
    return '<div class="cert-props-section">' +
      '<div class="cert-props-label"><i class="bx bx-palette"></i> Template</div>' +
      '<div class="cert-props-row"><label>Template</label>' +
        '<select id="certPropTemplate" onchange="CertDesigner.changeTemplate(this.value)" style="flex:1">' +
        BUILT_IN_TEMPLATES.map(function(t) {
          return '<option value="' + t.id + '"' + (_template.id === t.id ? ' selected' : '') + '>' + t.name + '</option>';
        }).join('') + '</select></div>' +
      '<div class="cert-props-row"><label>Warna</label>' +
        '<input type="color" id="certPropBgColor" value="' + _extractHex(_bgColor) + '" onchange="CertDesigner.changeBg(this.value)">' +
        '<span style="font-size:0.72rem;color:#94a3b8">' + _bgColor.substring(0, 20) + '</span></div>' +
      '<div class="cert-props-row"><label>Border</label>' +
        '<select onchange="CertDesigner.changeBorder(this.value)" style="flex:1">' +
        '<option value="none"' + (_borderStyle === 'none' ? ' selected' : '') + '>Tanpa</option>' +
        '<option value="blue"' + (_borderStyle === 'blue' ? ' selected' : '') + '>Biru</option>' +
        '<option value="gold"' + (_borderStyle === 'gold' ? ' selected' : '') + '>Emas</option>' +
        '<option value="green"' + (_borderStyle === 'green' ? ' selected' : '') + '>Hijau</option>' +
        '<option value="orange"' + (_borderStyle === 'orange' ? ' selected' : '') + '>Oranye</option>' +
        '</select></div>' +
      '<div class="cert-props-row"><label>Latar</label>' +
        '<input type="file" accept="image/*" onchange="CertDesigner.uploadBg(event)" style="font-size:0.72rem;flex:1"></div>' +
    '</div>';
  }

  function _renderTextProps(f) {
    var fonts = GoogleFontsLoader.getAllFonts();
    var fontOpts = fonts.map(function(fn) {
      return '<option value="' + fn + '"' + (f.fontFamily === fn ? ' selected' : '') + '>' + fn + '</option>';
    }).join('');
    return '<div class="cert-props-section">' +
      '<div class="cert-props-label"><i class="bx bx-text"></i> Properti Teks</div>' +
      '<div class="cert-props-row"><label>Label</label><input value="' + escHtml(f.label) + '" onchange="CertDesigner.updateField(\'label\',this.value)"></div>' +
      '<div class="cert-props-row"><label>Font</label><select onchange="CertDesigner.updateField(\'fontFamily\',this.value)">' + fontOpts + '</select></div>' +
      '<div class="cert-props-row"><label>Ukuran</label><input type="number" min="6" max="80" value="' + f.fontSize + '" onchange="CertDesigner.updateField(\'fontSize\',parseInt(this.value))" style="width:60px"> px</div>' +
      '<div class="cert-props-row"><label>Bold</label>' +
        '<div class="cert-props-btn-group">' +
          '<button' + (f.fontWeight === 'normal' ? ' class="active"' : '') + ' onclick="CertDesigner.updateField(\'fontWeight\',\'normal\')">No</button>' +
          '<button' + (f.fontWeight === 'bold' ? ' class="active"' : '') + ' onclick="CertDesigner.updateField(\'fontWeight\',\'bold\')">Yes</button>' +
        '</div></div>' +
      '<div class="cert-props-row"><label>Align</label>' +
        '<div class="cert-props-btn-group">' +
          '<button' + (f.align === 'left' ? ' class="active"' : '') + ' onclick="CertDesigner.updateField(\'align\',\'left\')"><i class="bx bx-align-left"></i></button>' +
          '<button' + (f.align === 'center' ? ' class="active"' : '') + ' onclick="CertDesigner.updateField(\'align\',\'center\')"><i class="bx bx-align-middle"></i></button>' +
          '<button' + (f.align === 'right' ? ' class="active"' : '') + ' onclick="CertDesigner.updateField(\'align\',\'right\')"><i class="bx bx-align-right"></i></button>' +
        '</div></div>' +
      '<div class="cert-props-row"><label>Warna</label><input type="color" value="' + f.color + '" onchange="CertDesigner.updateField(\'color\',this.value)"></div>' +
      '<div class="cert-props-row"><label>Posisi</label>' +
        '<input type="number" min="0" max="100" step="0.1" value="' + f.x + '" onchange="CertDesigner.updateField(\'x\',parseFloat(this.value))" style="width:55px"> , ' +
        '<input type="number" min="0" max="100" step="0.1" value="' + f.y + '" onchange="CertDesigner.updateField(\'y\',parseFloat(this.value))" style="width:55px"> %</div>' +
      '<div class="cert-props-row"><label>Opacity</label>' +
        '<input type="range" min="0" max="1" step="0.05" value="' + (f.opacity != null ? f.opacity : 1) + '" onchange="CertDesigner.updateField(\'opacity\',parseFloat(this.value))" style="flex:1"></div>' +
      '<div class="cert-props-row"><label>Rotasi</label>' +
        '<input type="range" min="-180" max="180" step="1" value="' + (f.rotation || 0) + '" onchange="CertDesigner.updateField(\'rotation\',parseInt(this.value))" style="flex:1"></div>' +
      '<div class="cert-props-row"><label>Teks</label><input value="' + escHtml(f.placeholder || '') + '" onchange="CertDesigner.updateField(\'placeholder\',this.value)"></div>' +
      '<div class="cert-color-presets">' +
        COLOR_PRESETS.map(function(c) {
          return '<div class="cert-color-swatch' + (f.color === c ? ' active' : '') + '" style="background:' + c + '" onclick="CertDesigner.updateField(\'color\',\'' + c + '\')"></div>';
        }).join('') +
      '</div>' +
      '<div style="margin-top:10px;display:flex;gap:6px">' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.duplicateField(' + _selectedFieldIdx + ')" style="flex:1"><i class="bx bx-copy"></i> Duplikat</button>' +
        '<button class="btn btn-sm btn-danger" onclick="CertDesigner.deleteField(' + _selectedFieldIdx + ')" style="flex:1"><i class="bx bx-trash"></i> Hapus</button>' +
      '</div>' +
    '</div>';
  }

  function _renderImageProps(f) {
    return '<div class="cert-props-section">' +
      '<div class="cert-props-label"><i class="bx bx-image"></i> Properti Gambar</div>' +
      '<div class="cert-props-row"><label>Label</label><input value="' + escHtml(f.label) + '" onchange="CertDesigner.updateField(\'label\',this.value)"></div>' +
      '<div class="cert-props-row"><label>Posisi</label>' +
        '<input type="number" min="0" max="100" step="0.1" value="' + f.x + '" onchange="CertDesigner.updateField(\'x\',parseFloat(this.value))" style="width:55px"> , ' +
        '<input type="number" min="0" max="100" step="0.1" value="' + f.y + '" onchange="CertDesigner.updateField(\'y\',parseFloat(this.value))" style="width:55px"> %</div>' +
      '<div class="cert-props-row"><label>Ukuran</label>' +
        '<input type="number" min="1" max="100" value="' + (f.width || 30) + '" onchange="CertDesigner.updateField(\'width\',parseInt(this.value))" style="width:55px"> × ' +
        '<input type="number" min="1" max="100" value="' + (f.height || 20) + '" onchange="CertDesigner.updateField(\'height\',parseInt(this.value))" style="width:55px"> %</div>' +
      '<div class="cert-props-row"><label>Opacity</label>' +
        '<input type="range" min="0" max="1" step="0.05" value="' + (f.opacity != null ? f.opacity : 1) + '" onchange="CertDesigner.updateField(\'opacity\',parseFloat(this.value))" style="flex:1"></div>' +
      '<div class="cert-props-row"><label>Rotasi</label>' +
        '<input type="range" min="-180" max="180" step="1" value="' + (f.rotation || 0) + '" onchange="CertDesigner.updateField(\'rotation\',parseInt(this.value))" style="flex:1"></div>' +
      '<div class="cert-props-row"><label>Fit</label>' +
        '<select onchange="CertDesigner.updateField(\'objectFit\',this.value)" style="flex:1">' +
          '<option value="contain"' + (f.objectFit === 'contain' ? ' selected' : '') + '>Contain</option>' +
          '<option value="cover"' + (f.objectFit === 'cover' ? ' selected' : '') + '>Cover</option>' +
          '<option value="fill"' + (f.objectFit === 'fill' ? ' selected' : '') + '>Fill</option>' +
        '</select></div>' +
      '<div style="margin-top:10px;display:flex;gap:6px">' +
        '<button class="btn btn-sm btn-outline" onclick="CertDesigner.duplicateField(' + _selectedFieldIdx + ')" style="flex:1"><i class="bx bx-copy"></i> Duplikat</button>' +
        '<button class="btn btn-sm btn-danger" onclick="CertDesigner.deleteField(' + _selectedFieldIdx + ')" style="flex:1"><i class="bx bx-trash"></i> Hapus</button>' +
      '</div>' +
    '</div>';
  }

  // ═══ STATUS BAR ═══
  function _renderStatusBar() {
    var pm = getPaperMm();
    return '<div class="cert-status-bar">' +
      '<div class="cert-status-group">' +
        '<span class="cert-status-item"><i class="bx bx-diamond"></i>' + _paperSize + ' (' + pm.w + '×' + pm.h + 'mm)</span>' +
        '<span class="cert-status-item"><i class="bx bx-margin"></i>' + _layout.marginLeft + 'mm</span>' +
        '<span class="cert-status-item"><i class="bx bx-grid"></i>' + (_layout.showGrid ? 'ON' : 'OFF') + '</span>' +
        '<span class="cert-status-item"><i class="bx bx-magnet"></i>' + (_layout.snapToGrid ? 'ON' : 'OFF') + '</span>' +
      '</div>' +
      '<div class="cert-status-group">' +
        '<span class="cert-status-item"><i class="bx bx-layer"></i>' + _fields.length + ' fields</span>' +
        '<span class="cert-status-item"><i class="bx bx-zoom-in"></i>' + _layout.zoom + '%</span>' +
      '</div>' +
    '</div>';
  }

  // ═══ EVENT BINDING ═══
  function _bindAllEvents() {
    var canvas = document.getElementById('certCanvas');
    if (!canvas) return;
    if (_canvasClickHandler) canvas.removeEventListener('mousedown', _canvasClickHandler);
    _canvasClickHandler = function(e) {
      if (e.target === canvas || e.target.classList.contains('cert-canvas-grid') ||
          e.target.classList.contains('cert-canvas-margin') || e.target.classList.contains('cert-canvas-guides')) {
        _selectedFieldIdx = null;
        _refreshAll();
      }
    };
    canvas.addEventListener('mousedown', _canvasClickHandler);
    canvas.querySelectorAll('.cert-field, .cert-field-image').forEach(function(el) {
      el.addEventListener('mousedown', _startDrag);
      el.addEventListener('touchstart', _startDragTouch, { passive: false });
    });
    if (_keyHandler) document.removeEventListener('keydown', _keyHandler);
    _keyHandler = function(e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
      if (_selectedFieldIdx === null) return;
      var step = e.shiftKey ? 2 : 0.5;
      var f = _fields[_selectedFieldIdx];
      if (e.key === 'ArrowLeft') { e.preventDefault(); f.x = Math.max(0, f.x - step); _refreshAll(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); f.x = Math.min(100, f.x + step); _refreshAll(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); f.y = Math.max(0, f.y - step); _refreshAll(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); f.y = Math.min(100, f.y + step); _refreshAll(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { CertDesigner.deleteField(_selectedFieldIdx); }
      else if (e.ctrlKey && e.key === 'z') { e.preventDefault(); CertDesigner.undo(); }
      else if (e.ctrlKey && e.key === 'y') { e.preventDefault(); CertDesigner.redo(); }
      else if (e.ctrlKey && e.key === 'd') { e.preventDefault(); CertDesigner.duplicateField(_selectedFieldIdx); }
    };
    document.addEventListener('keydown', _keyHandler);
  }

  // ═══ DRAG & DROP ═══
  function _startDrag(e) {
    e.preventDefault(); e.stopPropagation();
    var idx = parseInt(this.getAttribute('data-idx'));
    if (_fields[idx] && _fields[idx].locked) return;
    _dragging = idx; _selectedFieldIdx = idx;
    var rect = this.getBoundingClientRect();
    _offsetX = e.clientX - rect.left; _offsetY = e.clientY - rect.top;
    this.style.zIndex = '30';
    document.addEventListener('mousemove', _onDrag);
    document.addEventListener('mouseup', _stopDrag);
    _refreshAll();
  }

  function _startDragTouch(e) {
    e.preventDefault();
    var touch = e.touches[0];
    var idx = parseInt(this.getAttribute('data-idx'));
    if (_fields[idx] && _fields[idx].locked) return;
    _dragging = idx; _selectedFieldIdx = idx;
    var rect = this.getBoundingClientRect();
    _offsetX = touch.clientX - rect.left; _offsetY = touch.clientY - rect.top;
    this.style.zIndex = '30';
    document.addEventListener('touchmove', _onDragTouch, { passive: false });
    document.addEventListener('touchend', _stopDragTouch);
    _refreshAll();
  }

  function _onDrag(e) { if (_dragging !== null) _moveField(e.clientX, e.clientY); }
  function _onDragTouch(e) { e.preventDefault(); if (_dragging !== null) { _moveField(e.touches[0].clientX, e.touches[0].clientY); } }

  function _moveField(clientX, clientY) {
    var canvas = document.getElementById('certCanvas');
    if (!canvas) return;
    var cr = canvas.getBoundingClientRect();
    var x = Math.max(0, Math.min(clientX - cr.left - _offsetX, _canvasW - 20));
    var y = Math.max(0, Math.min(clientY - cr.top - _offsetY, _canvasH - 10));
    var newX = _snapVal(x / _canvasW * 100);
    var newY = _snapVal(y / _canvasH * 100);
    _fields[_dragging].x = newX;
    _fields[_dragging].y = newY;
    var el = canvas.querySelector('[data-idx="' + _dragging + '"]');
    if (el) { el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px'; }
  }

  function _stopDrag() { document.removeEventListener('mousemove', _onDrag); document.removeEventListener('mouseup', _stopDrag); _finishDrag(); }
  function _stopDragTouch() { document.removeEventListener('touchmove', _onDragTouch); document.removeEventListener('touchend', _stopDragTouch); _finishDrag(); }
  function _finishDrag() { _dragging = null; _refreshAll(); }

  function _cleanupDocListeners() {
    document.removeEventListener('mousemove', _onDrag);
    document.removeEventListener('mouseup', _stopDrag);
    document.removeEventListener('touchmove', _onDragTouch);
    document.removeEventListener('touchend', _stopDragTouch);
    if (_keyHandler) document.removeEventListener('keydown', _keyHandler);
  }

  // ═══ REFRESH ═══
  function _refreshAll() {
    var layers = document.getElementById('certLayersList');
    if (layers) layers.innerHTML = _renderLayersList();
    var canvas = document.getElementById('certCanvas');
    if (canvas) {
      canvas.style.width = _canvasW + 'px';
      canvas.style.height = _canvasH + 'px';
      canvas.innerHTML = _renderMarginGuides() + (_layout.showGrid ? _renderGridOverlay() : '') +
        '<div id="certCanvasGuides" class="cert-canvas-guides"></div>' + _renderCanvasFields();
      _bindAllEvents();
    }
    var rp = document.querySelector('.cert-right-panel');
    if (rp) rp.innerHTML = _renderRightPanelContent();
    var sb = document.querySelector('.cert-status-bar');
    if (sb) {
      var pm = getPaperMm();
      sb.innerHTML = '<div class="cert-status-group">' +
        '<span class="cert-status-item"><i class="bx bx-diamond"></i>' + _paperSize + ' (' + pm.w + '×' + pm.h + 'mm)</span>' +
        '<span class="cert-status-item"><i class="bx bx-margin"></i>' + _layout.marginLeft + 'mm</span>' +
        '<span class="cert-status-item"><i class="bx bx-grid"></i>' + (_layout.showGrid ? 'ON' : 'OFF') + '</span>' +
        '<span class="cert-status-item"><i class="bx bx-magnet"></i>' + (_layout.snapToGrid ? 'ON' : 'OFF') + '</span>' +
      '</div>' +
      '<div class="cert-status-group">' +
        '<span class="cert-status-item"><i class="bx bx-layer"></i>' + _fields.length + ' fields</span>' +
        '<span class="cert-status-item"><i class="bx bx-zoom-in"></i>' + _layout.zoom + '%</span>' +
      '</div>';
    }
    var zd = document.getElementById('certZoomDisplay');
    if (zd) zd.textContent = _layout.zoom + '%';
  }

  // ═══ PUBLIC OPERATIONS ═══
  function selectField(idx) { _selectedFieldIdx = idx; _refreshAll(); }

  function addTextField() {
    _pushUndo();
    _fields.push({
      id: 'custom_' + Date.now(), label: 'Teks Baru', type: 'text',
      x: 30, y: 50, fontSize: 14, fontWeight: 'normal', color: '#333333',
      align: 'center', placeholder: 'Teks', fontFamily: 'Inter',
      opacity: 1, rotation: 0, visible: true, locked: false, zIndex: _maxZIndex() + 1
    });
    _selectedFieldIdx = _fields.length - 1;
    _refreshAll();
    showToast('Field teks ditambahkan');
  }

  function handleImageUpload(e) {
    var file = e.target.files[0];
    if (!file) return;
    var formData = new FormData();
    formData.append('file', file);
    showToast('Mengupload gambar...', 'info');
    fetch('/api/upload-image', { method: 'POST', body: formData })
      .then(function(r) { return r.json(); })
      .then(function(res) {
        if (res.ok && res.url) {
          _pushUndo();
          _fields.push({
            id: 'img_' + Date.now(), label: file.name, type: 'image',
            x: 30, y: 40, width: 30, height: 20, src: res.url,
            objectFit: 'contain', opacity: 1, rotation: 0,
            visible: true, locked: false, zIndex: _maxZIndex() + 1
          });
          _selectedFieldIdx = _fields.length - 1;
          _refreshAll();
          showToast('Gambar berhasil diupload');
        } else {
          showToast('Gagal upload: ' + (res.error || 'Unknown'), 'error');
        }
      })
      .catch(function(err) {
        console.error('Upload error:', err);
        showToast('Gagal upload gambar', 'error');
      });
    e.target.value = '';
  }

  function updateField(prop, val) {
    if (_selectedFieldIdx === null || _selectedFieldIdx >= _fields.length) return;
    _pushUndo();
    _fields[_selectedFieldIdx][prop] = val;
    _refreshAll();
  }

  function duplicateField(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    var clone = JSON.parse(JSON.stringify(_fields[idx]));
    clone.id = 'copy_' + Date.now();
    clone.label = clone.label + ' (copy)';
    clone.x += 3; clone.y += 3;
    clone.zIndex = _maxZIndex() + 1;
    _fields.push(clone);
    _selectedFieldIdx = _fields.length - 1;
    _refreshAll();
    showToast('Field diduplikat');
  }

  function deleteField(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    _fields.splice(idx, 1);
    _selectedFieldIdx = null;
    _refreshAll();
    showToast('Field dihapus');
  }

  function moveLayerUp(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    var current = _fields[idx].zIndex || 0;
    _fields[idx].zIndex = current + 1;
    _refreshAll();
  }

  function moveLayerDown(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    var current = _fields[idx].zIndex || 0;
    _fields[idx].zIndex = Math.max(0, current - 1);
    _refreshAll();
  }

  function toggleVisibility(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    _fields[idx].visible = _fields[idx].visible === false ? true : false;
    _refreshAll();
  }

  function toggleLock(idx) {
    if (idx < 0 || idx >= _fields.length) return;
    _pushUndo();
    _fields[idx].locked = !_fields[idx].locked;
    _refreshAll();
  }

  // ═══ ALIGNMENT ═══
  function alignField(mode) {
    if (_selectedFieldIdx === null || _selectedFieldIdx >= _fields.length) return;
    _pushUndo();
    var f = _fields[_selectedFieldIdx];
    var ml = _layout.marginLeft, mr = _layout.marginRight;
    var mt = _layout.marginTop, mb = _layout.marginBottom;
    var uw = 100 - ml - mr, uh = 100 - mt - mb;
    if (mode === 'left') f.x = ml;
    else if (mode === 'centerH') f.x = ml + uw / 2;
    else if (mode === 'right') f.x = 100 - mr;
    else if (mode === 'top') f.y = mt;
    else if (mode === 'centerV') f.y = mt + uh / 2;
    else if (mode === 'bottom') f.y = 100 - mb;
    _refreshAll();
  }

  function distributeFields(axis) {
    if (_fields.length < 3) return;
    _pushUndo();
    var sorted = _fields.slice().sort(function(a, b) { return axis === 'vertical' ? a.y - b.y : a.x - b.x; });
    var first = sorted[0], last = sorted[sorted.length - 1];
    var range = axis === 'vertical' ? (last.y - first.y) : (last.x - first.x);
    if (range === 0) return;
    var step = range / (sorted.length - 1);
    sorted.forEach(function(f, i) {
      var val = (axis === 'vertical' ? first.y : first.x) + step * i;
      if (axis === 'vertical') f.y = Math.round(val * 10) / 10;
      else f.x = Math.round(val * 10) / 10;
    });
    _refreshAll();
  }

  function autoLayout() {
    _pushUndo();
    var g = { header: [], school: [], title: [], body: [], sigL: [], sigR: [], date: [], custom: [] };
    _fields.forEach(function(f) {
      if (f.id === 'nomor_surat') g.header.push(f);
      else if (f.id === 'nama_sekolah' || f.id === 'alamat_sekolah') g.school.push(f);
      else if (f.id === 'judul') g.title.push(f);
      else if (['deskripsi','nama_siswa','kelas','prestasi'].indexOf(f.id) >= 0) g.body.push(f);
      else if (f.id === 'ttd_guru' || f.id === 'nama_guru') g.sigL.push(f);
      else if (f.id === 'ttd_kasek' || f.id === 'nama_kasek') g.sigR.push(f);
      else if (f.id === 'tanggal') g.date.push(f);
      else g.custom.push(f);
    });
    var ml = _layout.marginLeft, mt = _layout.marginTop;
    var uw = 100 - ml - _layout.marginRight;
    var y = mt + 3;
    g.header.forEach(function(f) { f.x = ml + uw * 0.7; f.y = y; f.align = 'right'; }); y += 5;
    g.school.forEach(function(f, i) { f.x = ml + uw / 2; f.y = y + i * 4; f.align = 'center'; }); y += g.school.length * 4 + 3;
    g.title.forEach(function(f) { f.x = ml + uw / 2; f.y = y; f.align = 'center'; }); y += 8;
    g.body.forEach(function(f, i) {
      f.x = ml + uw / 2; f.y = y + i * 5.5; f.align = 'center';
      if (f.id === 'nama_siswa') { f.fontSize = 20; f.fontWeight = 'bold'; f.color = '#1e293b'; }
      if (f.id === 'prestasi') { f.color = '#dc2626'; f.fontWeight = 'bold'; }
    }); y += g.body.length * 5.5 + 4;
    g.sigL.forEach(function(f, i) { f.x = ml + 5; f.y = y + i * 5; f.align = 'center'; });
    g.sigR.forEach(function(f, i) { f.x = ml + uw * 0.65; f.y = y + i * 5; f.align = 'center'; });
    g.date.forEach(function(f) { f.x = ml + 2; f.y = y - 3; f.align = 'left'; });
    g.custom.forEach(function(f) { f.x = ml + uw / 2; f.y = 50; f.align = 'center'; });
    _refreshAll();
    showToast('Semua field otomatis diatur');
  }

  // ═══ ZOOM ═══
  function zoomIn() { setZoom(Math.min(200, _layout.zoom + 10)); }
  function zoomOut() { setZoom(Math.max(25, _layout.zoom - 10)); }
  function zoomFit() {
    var pm = getPaperMm();
    var maxW = window.innerWidth - 580;
    var maxH = window.innerHeight - 160;
    var fitW = Math.floor(maxW / pm.w * 100);
    var fitH = Math.floor(maxH / pm.h * 100);
    setZoom(Math.min(fitW, fitH, 200));
  }
  function setZoom(pct) {
    _layout.zoom = pct;
    _recalcCanvas();
    _refreshAll();
  }

  // ═══ LAYOUT SETTINGS ═══
  function changePaper(size) {
    _paperSize = size;
    var pm = getPaperMm();
    if (size !== 'Custom') { _customW = pm.w; _customH = pm.h; }
    _selectedFieldIdx = null;
    _recalcCanvas();
    _refreshAll();
  }

  function updateCustom() {
    var cw = document.getElementById('certPropCustomW');
    var ch = document.getElementById('certPropCustomH');
    if (cw) _customW = Math.max(50, Math.min(parseInt(cw.value) || 210, 1000));
    if (ch) _customH = Math.max(50, Math.min(parseInt(ch.value) || 297, 1000));
    _selectedFieldIdx = null;
    _recalcCanvas();
    _refreshAll();
  }

  function setOrientation(dir) {
    _layout.orientation = dir;
    var pm = getPaperMm();
    if (dir === 'landscape' && pm.w < pm.h) {
      _customW = pm.h; _customH = pm.w;
      if (_paperSize !== 'Custom') { _paperSize = 'Custom'; }
    } else if (dir === 'portrait' && pm.w > pm.h) {
      _customW = pm.h; _customH = pm.w;
      if (_paperSize !== 'Custom') { _paperSize = 'Custom'; }
    }
    _recalcCanvas();
    _refreshAll();
  }

  function setMargin(side, val) {
    var v = Math.max(0, Math.min(parseInt(val) || 0, 40));
    if (side === 'top') _layout.marginTop = v;
    else if (side === 'right') _layout.marginRight = v;
    else if (side === 'bottom') _layout.marginBottom = v;
    else if (side === 'left') _layout.marginLeft = v;
    _refreshAll();
  }

  function toggleGrid() { _layout.showGrid = !_layout.showGrid; _refreshAll(); }
  function toggleSnap() { _layout.snapToGrid = !_layout.snapToGrid; _refreshAll(); }

  function changeTemplate(id) {
    var t = BUILT_IN_TEMPLATES.find(function(tpl) { return tpl.id === id; });
    if (t) {
      _template = t; _bgColor = t.bg; _borderStyle = t.border;
      _selectedFieldIdx = null;
      _refreshAll();
    }
  }

  function changeBg(color) { _bgColor = color; _template = { id: 'custom', name: 'Custom', bg: color, border: _borderStyle }; _refreshAll(); }
  function changeBorder(style) { _borderStyle = style; _refreshAll(); }

  function uploadBg(e) {
    var file = e.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) { _bgColor = ev.target.result; _template = { id: 'custom_img', name: 'Upload', bg: ev.target.result, border: 'none' }; _refreshAll(); };
    reader.readAsDataURL(file);
  }

  // ═══ UNDO/REDO ═══
  function undo() {
    if (!_undoStack.length) return;
    _redoStack.push(JSON.stringify(_fields));
    _fields = JSON.parse(_undoStack.pop());
    _selectedFieldIdx = null;
    _refreshAll();
    showToast('Undo');
  }

  function redo() {
    if (!_redoStack.length) return;
    _undoStack.push(JSON.stringify(_fields));
    _fields = JSON.parse(_redoStack.pop());
    _selectedFieldIdx = null;
    _refreshAll();
    showToast('Redo');
  }

  function resetFields() {
    _pushUndo();
    _fields = DEFAULT_FIELDS.map(function(f) { return JSON.parse(JSON.stringify(f)); });
    _selectedFieldIdx = null;
    _refreshAll();
    showToast('Reset ke default');
  }

  // ═══ SAVE ═══
  function save() {
    if (_onSave) _onSave({
      fields: JSON.parse(JSON.stringify(_fields)),
      template: _template,
      paperSize: _paperSize,
      customW: _customW,
      customH: _customH,
      layout: JSON.parse(JSON.stringify(_layout))
    });
    navigate('sertifikat');
  }

  // ═══ GETTERS ═══
  function getFields() { return _fields; }
  function getTemplate() { return _template; }
  function getPaperSize() { return _paperSize; }
  function getCustomSize() { return { w: _customW, h: _customH }; }
  function getLayout() { return JSON.parse(JSON.stringify(_layout)); }
  function getPaperMmSize() { return getPaperMm(); }

  // ═══ PDF GENERATION ═══
  function generateCertificateForStudent(siswa, nomorIdx, allFields, template, paperMm, opts) {
    opts = opts || {};
    var canvas = document.createElement('div');
    var cw = Math.round(paperMm.w * 3.78);
    var ch = Math.round(paperMm.h * 3.78);
    var s = cw / paperMm.w;
    var bg = (template.bg.indexOf('linear') >= 0 || template.bg.indexOf('radial') >= 0 || template.bg.indexOf('data:') >= 0)
      ? 'background:' + template.bg : 'background-color:' + template.bg;
    canvas.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:' + cw + 'px;height:' + ch + 'px;' + bg + ';overflow:hidden;font-family:Inter,sans-serif');
    if (template.border && template.border !== 'none') {
      var bc = { gold:'#d4a843', blue:'#2563eb', green:'#16a34a', orange:'#ea580c' }[template.border] || '#94a3b8';
      canvas.style.border = '4px double ' + bc;
    }

    var sek = opts.sekolahData || (typeof data !== 'undefined' && data.sekolah) || {};
    var guruList = opts.guruList || (typeof data !== 'undefined' && data.guru) || [];
    var tgl = new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' });
    var nomorFmt = opts.nomorFmt || '001/Sertifikat/{tahun}';
    var tahun = opts.tahun || new Date().getFullYear();
    var nomorStr = nomorFmt.replace('{tahun}', tahun).replace('{idx}', String(nomorIdx).padStart(3, '0'));

    allFields
      .filter(function(f) { return f.visible !== false; })
      .sort(function(a, b) { return (a.zIndex || 0) - (b.zIndex || 0); })
      .forEach(function(f) {
        var el = document.createElement('div');
        var left = f.x / 100 * cw;
        var top = f.y / 100 * ch;

        if (f.type === 'image') {
          el.setAttribute('style', 'position:absolute;left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;width:' + Math.round((f.width || 30) / 100 * cw) + 'px;height:' + Math.round((f.height || 20) / 100 * ch) + 'px;opacity:' + (f.opacity != null ? f.opacity : 1) + ';transform:rotate(' + (f.rotation || 0) + 'deg)');
          var img = document.createElement('img');
          img.src = f.src || '';
          img.style.cssText = 'width:100%;height:100%;object-fit:' + (f.objectFit || 'contain');
          el.appendChild(img);
          canvas.appendChild(el);
          return;
        }

        var val = f.placeholder || '';
        if (f.id === 'nama_siswa') val = siswa.nama || '';
        else if (f.id === 'kelas') val = 'Kelas ' + (siswa.kelas || '');
        else if (f.id === 'nomor_surat') val = nomorStr;
        else if (f.id === 'nama_sekolah') val = sek.nama || 'SD NEGERI';
        else if (f.id === 'alamat_sekolah') val = sek.alamat || '';
        else if (f.id === 'tanggal') val = tgl;
        else if (f.id === 'ttd_kasek') val = 'Kepala Sekolah';
        else if (f.id === 'ttd_guru') val = 'Wali Kelas';
        else if (f.id === 'nama_kasek') val = '(' + (sek.kepalaSekolah || '________________') + ')';
        else if (f.id === 'nama_guru') {
          var guru = null;
          if (siswa.waliKelas && guruList.length) {
            guru = guruList.find(function(g) { return g.nama === siswa.waliKelas; });
          }
          val = guru ? '(' + guru.nama + ')' : '( __________________ )';
        }
        el.setAttribute('style', 'position:absolute;left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;font-size:' + Math.round(f.fontSize * s * 0.75) + 'px;font-weight:' + f.fontWeight + ';font-family:' + (f.fontFamily || 'Inter') + ',sans-serif;color:' + f.color + ';text-align:' + (f.align || 'left') + ';white-space:nowrap;padding:2px 4px;opacity:' + (f.opacity != null ? f.opacity : 1) + ';transform:rotate(' + (f.rotation || 0) + 'deg)');
        el.textContent = val;
        canvas.appendChild(el);
      });
    return canvas;
  }

  // ═══ PUBLIC API ═══
  return {
    init: init,
    renderDesigner: renderDesigner,
    selectField: selectField,
    addTextField: addTextField,
    handleImageUpload: handleImageUpload,
    updateField: updateField,
    duplicateField: duplicateField,
    deleteField: deleteField,
    moveLayerUp: moveLayerUp,
    moveLayerDown: moveLayerDown,
    toggleVisibility: toggleVisibility,
    toggleLock: toggleLock,
    alignField: alignField,
    distributeFields: distributeFields,
    autoLayout: autoLayout,
    changePaper: changePaper,
    updateCustom: updateCustom,
    setOrientation: setOrientation,
    setMargin: setMargin,
    toggleGrid: toggleGrid,
    toggleSnap: toggleSnap,
    changeTemplate: changeTemplate,
    changeBg: changeBg,
    changeBorder: changeBorder,
    uploadBg: uploadBg,
    zoomIn: zoomIn,
    zoomOut: zoomOut,
    zoomFit: zoomFit,
    setZoom: setZoom,
    undo: undo,
    redo: redo,
    resetFields: resetFields,
    save: save,
    getFields: getFields,
    getTemplate: getTemplate,
    getPaperSize: getPaperSize,
    getCustomSize: getCustomSize,
    getLayout: getLayout,
    getPaperMmSize: getPaperMmSize,
    generateCertificateForStudent: generateCertificateForStudent,
    PAPER_SIZES: PAPER_SIZES,
    BUILT_IN_TEMPLATES: BUILT_IN_TEMPLATES,
    DEFAULT_FIELDS: DEFAULT_FIELDS
  };
})();
