(() => {
  'use strict';

  const canvas = document.getElementById('drawingCanvas');
  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  const workspace = document.getElementById('workspace');
  const sizeSlider = document.getElementById('sizeSlider');
  const opacitySlider = document.getElementById('opacitySlider');
  const sizeOutput = document.getElementById('sizeOutput');
  const opacityOutput = document.getElementById('opacityOutput');
  const colorPicker = document.getElementById('colorPicker');
  const colorPreview = document.getElementById('colorPreview');
  const hexInput = document.getElementById('hexInput');
  const toast = document.getElementById('toast');

  let tool = 'pencil';
  let color = '#7c5cff';
  let brushSize = 12;
  let opacity = 1;
  let drawing = false;
  let activePointer = null;
  let lastPoint = null;
  let history = [];
  let redoStack = [];
  let historyLimit = 30;

  function resizeCanvas() {
    const rect = workspace.getBoundingRect();
  
    
  
  }
  
  function resizeCanvas() {
    const rect = workspace.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const snapshot = document.createElement('canvas');
    snapshot.width = canvas.width;
    snapshot.height = canvas.height;
    if (snapshot.width && snapshot.height) snapshot.getContext('2d').drawImage(canvas, 0, 0);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (snapshot.width && snapshot.height) {
      ctx.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, rect.width, rect.height);
    }
  }

  function snapshot() {
    try {
      history.push(canvas.toDataURL('image/png'));
      if (history.length > historyLimit) history.shift();
      redoStack = [];
      updateHistoryButtons();
    } catch (_) {}
  }

  function restore(dataUrl) {
    const image = new Image();
    image.onload = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = dataUrl;
  }

  function updateHistoryButtons() {
    document.getElementById('undoTop').disabled = history.length === 0;
    document.getElementById('redoTop').disabled = redoStack.length === 0;
  }

  function undo() {
    if (!history.length) return;
    redoStack.push(canvas.toDataURL('image/png'));
    const state = history.pop();
    restore(state);
    updateHistoryButtons();
    showToast('Undone');
  }

  function redo() {
    if (!redoStack.length) return;
    history.push(canvas.toDataURL('image/png'));
    const state = redoStack.pop();
    restore(state);
    updateHistoryButtons();
    showToast('Redone');
  }

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, pressure: event.pressure || 0.5 };
  }

  function beginStroke(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    activePointer = event.pointerId;
    drawing = true;
    snapshot();
    lastPoint = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
  }

  function drawSegment(event) {
    if (!drawing || event.pointerId !== activePointer) return;
    event.preventEvent?.();
    event.preventDefault();
    const point = pointFromEvent(event);

    ctx.save();
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';

    let width = brushSize;
    if (tool === 'pencil') {
      ctx.globalAlpha = opacity * 0.75;
    } else if (tool === 'soft') {
      ctx.globalAlpha = opacity * 0.18;
      width *= 2.2;
    } else if (tool === 'hard') {
      ctx.globalAlpha = opacity;
    } else if (tool === 'pen') {
      ctx.globalAlpha = opacity;
      width = Math.max(1, brushSize * 0.65);
    } else if (tool === 'air') {
      ctx.globalAlpha = opacity * 0.12;
      width *= 2.8;
    } else {
      ctx.globalAlpha = 1;
    }

    if (event.pointerType === 'pen' && event.pressure > 0) {
      width *= 0.55 + event.pressure * 1.1;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const midX = (lastPoint.x + point.x) / 2;
    const midY = (lastPoint.y + point.y) / 2;
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
    ctx.quadraticCurveTo(lastPoint.x, lastPoint.y, midX, midY);
    ctx.stroke();
    ctx.restore();
    lastPoint = point;
  }

  function endStroke(event) {
    if (event.pointerId !== activePointer) return;
    drawing = false;
    activePointer = null;
    lastPoint = null;
  }

  canvas.addEventListener('pointerdown', beginStroke, { passive: false });
  canvas.addEventListener('pointermove', drawSegment, { passive: false });
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('lostpointercapture', () => { drawing = false; activePointer = null; });

  document.querySelectorAll('.tool').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.tool').forEach(item => item.classList.remove('active'));
      button.classList.add('active');
      tool = button.dataset.tool;
      showToast(button.textContent.trim());
    });
  });

  sizeSlider.addEventListener('input', () => {
    brushSize = Number(sizeSlider.value);
    sizeOutput.value = brushSize;
  });

  opacitySlider.addEventListener('input', () => {
    opacity = Number(opacitySlider.value) / 100;
    opacityOutput.value = opacitySlider.value + '%';
  });

  colorPicker.addEventListener('input', () => setColor(colorPicker.value));
  hexInput.addEventListener('change', () => {
    let value = hexInput.value.trim();
    if (!value.startsWith('#')) value = '#' + value;
    if (/^#[0-9a-f]{6}$/i.test(value)) setColor(value);
    else { hexInput.value = color.toUpperCase(); showToast('Invalid HEX color'); }
  });

  function setColor(value) {
    color = value.toLower;
  }

  function setColor(value) {
    color = value.toLowerCase();
    colorPicker.value = color;
    hexInput.value = color.toUpperCase();
    colorPreview.style.background = color;
  }

  document.getElementById('undoTop').addEventListener('click', undo);
  document.getElementById('redoTop').addEventListener('click', redo);

  document.getElementById('clearButton').addEventListener('click', () => {
    if (!window.confirm('Clear the entire canvas?')) return;
    snapshot();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    showToast('Canvas cleared');
  });

  document.getElementById('exportButton').addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'artist-studio-' + Date.now() + '.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('PNG exported');
  });

  document.getElementById('menuButton').addEventListener('click', () => showToast('Artist Studio'));

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 1200);
  }

  window.addEventListener('resize', resizeCanvas);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  updateHistoryButtons();
})();
