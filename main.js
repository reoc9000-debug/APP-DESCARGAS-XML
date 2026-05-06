console.log('Main.js: Initializing...');

// UI Elements
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const compressBtn = document.getElementById('compressBtn');
const compressionMode = document.getElementById('compressionMode');
const grayscaleCheckbox = document.getElementById('grayscale');
const loading = document.getElementById('loading');
const progressContainer = document.getElementById('progressContainer');
const progressBar = document.getElementById('progressBar');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const downloadBtn = document.getElementById('downloadBtn');
const fileInfo = document.getElementById('fileInfo');
const savingsText = document.getElementById('savingsText');
const compressedSizeText = document.getElementById('compressedSize');
const originalSizeText = document.getElementById('originalSize');
const fileNameText = document.getElementById('fileName');
const modeHint = document.getElementById('modeHint');

let selectedFile = null;
let compressedPdfBytes = null;

const HINTS = {
              prof_ultra: 'Máxima compresión rasterizando PDF a imagenes de 100 DPI. Texto no será seleccional.',
  structural: 'Ideal para documentos digitales. Mantiene texto seleccionable y enlaces.',
  prof_recommended: 'Usa motor Python (PyMuPDF). Compresión balanceada de imágenes y fuentes.',
  prof_high: 'Máxima calidad visual con optimización profesional.',
  prof_extreme: 'Compresión máxima reduciendo DPI y calidad de imagen agresivamente.',
  balanced: 'Modo rasterizado balanceado (Local).',
  email: 'Optimizado para enviar por correo (Local).',
  minimum: 'Calidad mínima, peso mínimo (Local).'
};

// Update hint on change
compressionMode.addEventListener('change', () => {
  if (modeHint) {
    modeHint.innerText = HINTS[compressionMode.value] || '';
  }
});

// Backend Health Monitoring
async function checkBackendStatus() {
  try {
    const response = await fetch('http://localhost:8080/health');
    if (response.ok) {
      statusDot.className = 'status-dot online';
      statusText.innerText = 'Motor Profesional Conectado';
    } else {
      throw new Error();
    }
  } catch (e) {
    statusDot.className = 'status-dot offline';
    statusText.innerText = 'Motor Profesional Desconectado';
  }
}

// Polling
checkBackendStatus();
setInterval(checkBackendStatus, 5000);

// File Selection Logic
dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

function handleFiles(files) {
  if (files.length > 0) {
    selectedFile = files[0];
    document.getElementById('controls').style.display = 'block';
    fileNameText.innerText = selectedFile.name;
    originalSizeText.innerText = formatBytes(selectedFile.size);
    fileInfo.style.display = 'block';
    console.log('File selected:', selectedFile.name);
  }
}

function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Compression Logic
compressBtn.addEventListener('click', async () => {
  if (!selectedFile) return;

  const mode = compressionMode.value;
  const useGrayscale = grayscaleCheckbox.checked;

  loading.style.display = 'block';
  progressContainer.style.display = 'block';
  progressBar.style.width = '0%';
  downloadBtn.style.display = 'none';

  try {
    let result;
    if (mode.startsWith('prof_')) {
      result = await compressProfessional(selectedFile, mode, useGrayscale);
    } else {
      alert('Modo local no implementado. Por favor use los modos Profesionales.');
      loading.style.display = 'none';
      return;
    }

    compressedPdfBytes = result;
    const originalSize = selectedFile.size;
    const compressedSize = result.length;
    const savings = ((originalSize - compressedSize) / originalSize) * 100;

    compressedSizeText.innerText = formatBytes(compressedSize);
    savingsText.innerText = `${savings.toFixed(1)}% de ahorro!`;
    savingsText.style.color = savings > 0 ? '#00d2d3' : '#ff7675';

    downloadBtn.style.display = 'inline-block';
    loading.style.display = 'none';
    progressBar.style.width = '100%';
  } catch (e) {
    console.error('Compression Error:', e);
    alert(e.message);
    loading.style.display = 'none';
  }
});

async function compressProfessional(file, mode, useGrayscale) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('mode', mode);
  formData.append('grayscale', useGrayscale);

  try {
    const response = await fetch('http://localhost:8080/compress', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error del Servidor: ${errorText}`);
    }

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  } catch (e) {
    if (e.message.includes('Error del Servidor')) throw e;
    throw new Error('No se pudo conectar con el Motor Profesional. Asegúrese de que server.py esté corriendo.');
  }
}

downloadBtn.addEventListener('click', () => {
  if (!compressedPdfBytes) return;
  const blob = new Blob([compressedPdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `compressed_${selectedFile.name}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});