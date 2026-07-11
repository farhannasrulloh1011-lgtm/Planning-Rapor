function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,6);
}

function avg(arr) {
  if (!arr || !arr.length) return 0;
  var nums = arr.filter(function(v) { return v !== '' && v !== null && v !== undefined; }).map(Number);
  if (nums.length === 0) return 0;
  return nums.reduce(function(a,b) { return a+b; }, 0) / nums.length;
}

function escHtml(s) {
  if (!s) return '';
  return String(s).replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function downloadFile(content, filename, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  return d.toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' });
}

function dataURLtoBlob(dataURL) {
  var parts = dataURL.split(',');
  var mime = parts[0].match(/:(.*?);/)[1];
  var bytes = atob(parts[1]);
  var arr = new Uint8Array(bytes.length);
  for (var i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
