/* =========================================================
   Precious Sentiment Analysis — Script
   Handles: sidebar nav, theme toggle, file parsing (CSV/TXT/Excel),
   calling the Flask backend, rendering charts, and PDF export.
   ========================================================= */

window.addEventListener('load', () => {
  setTimeout(() => document.getElementById('loader').classList.add('hide'), 400);
});

// ---------- Toast ----------
const toastEl = document.getElementById('toast');
let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ---------- Sidebar navigation ----------
const navLinks = document.querySelectorAll('.nav-link');
const pages = document.querySelectorAll('.page');
const pageTitle = document.getElementById('page-title');

function goToPage(pageId) {
  pages.forEach(p => p.classList.toggle('active', p.id === pageId));
  navLinks.forEach(l => l.classList.toggle('active', l.dataset.page === pageId));
  const activeLink = [...navLinks].find(l => l.dataset.page === pageId);
  if (activeLink) pageTitle.textContent = activeLink.textContent.trim();
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

navLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    goToPage(link.dataset.page);
  });
});

document.querySelectorAll('[data-goto]').forEach(btn => {
  btn.addEventListener('click', () => goToPage(btn.dataset.goto));
});

// ---------- Mobile sidebar toggle ----------
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// ---------- Theme toggle ----------
const themeToggle = document.getElementById('theme-toggle');
themeToggle.addEventListener('click', () => {
  const isDark = document.documentElement.classList.toggle('dark');
  themeToggle.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
});

// ---------- State ----------
let currentReviews = [];
let pieChart, barChart;

// ---------- Load sample reviews on start ----------
async function loadSampleReviews() {
  try {
    const res = await fetch('/api/sample-reviews');
    const data = await res.json();
    currentReviews = data.reviews;
    renderPreview(currentReviews.map(r => ({ text: r, sentiment: null })));
  } catch {
    showToast('Could not reach backend — is the server running?');
  }
}
loadSampleReviews();

// ---------- Dataset page: file upload ----------
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const uploadStatus = document.getElementById('upload-status');

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('drag-over');
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files.length) handleFile(fileInput.files[0]);
});

function handleFile(file) {
  const name = file.name.toLowerCase();
  uploadStatus.textContent = `Reading ${file.name}…`;

  if (name.endsWith('.csv')) {
    Papa.parse(file, {
      complete: (result) => {
        const rows = result.data.flat().filter(Boolean);
        finishUpload(rows, file.name);
      }
    });
  } else if (name.endsWith('.txt')) {
    const reader = new FileReader();
    reader.onload = () => {
      const lines = reader.result.split('\n').map(l => l.trim()).filter(Boolean);
      finishUpload(lines, file.name);
    };
    reader.readAsText(file);
  } else if (name.endsWith('.xlsx')) {
    const reader = new FileReader();
    reader.onload = () => {
      const workbook = XLSX.read(reader.result, { type: 'binary' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }).flat().filter(Boolean);
      finishUpload(rows, file.name);
    };
    reader.readAsBinaryString(file);
  } else {
    showToast('Unsupported file type — use CSV, TXT, or XLSX');
  }
}

function finishUpload(rows, filename) {
  currentReviews = rows.map(String);
  uploadStatus.textContent = `Loaded ${currentReviews.length} reviews from ${filename}. Click "Run Sentiment Analysis" to continue.`;
  renderPreview(currentReviews.map(r => ({ text: r, sentiment: null })));
  showToast(`${currentReviews.length} reviews loaded ✅`);
}

document.getElementById('load-sample-btn').addEventListener('click', () => {
  loadSampleReviews();
  showToast('Sample data loaded ✅');
});

function renderPreview(rows) {
  const tbody = document.getElementById('preview-body');
  tbody.innerHTML = '';
  rows.slice(0, 12).forEach(row => {
    const tr = document.createElement('tr');
    const sentimentCell = row.sentiment
      ? `<td class="sentiment-cell ${row.sentiment}">${row.sentiment}</td>`
      : `<td class="sentiment-cell">—</td>`;
    tr.innerHTML = `<td>${escapeHtml(row.text)}</td>${sentimentCell}`;
    tbody.appendChild(tr);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Run batch analysis ----------
let lastBatchResult = null;

async function runBatchAnalysis() {
  if (!currentReviews.length) {
    showToast('No reviews loaded yet');
    return;
  }
  showToast('Analyzing reviews…');
  try {
    const res = await fetch('/api/analyze-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviews: currentReviews })
    });
    if (!res.ok) throw new Error('Backend error');
    const data = await res.json();
    lastBatchResult = data;
    renderDashboard(data);
    renderInsights(data);
    renderPreview(data.reviews.map(r => ({ text: r.text, sentiment: r.sentiment })));
    showToast('Analysis complete ✅');
    goToPage('dashboard');
  } catch (err) {
    console.error(err);
    showToast('Could not reach backend — is the Flask server running?');
  }
}

document.getElementById('run-analysis-btn').addEventListener('click', runBatchAnalysis);
document.getElementById('analyze-sample-btn').addEventListener('click', async () => {
  await loadSampleReviews();
  runBatchAnalysis();
});

// ---------- Dashboard rendering ----------
function renderDashboard(data) {
  document.getElementById('stat-total').textContent = data.total;
  document.getElementById('stat-positive').textContent = data.positive;
  document.getElementById('stat-negative').textContent = data.negative;
  document.getElementById('stat-neutral').textContent = data.neutral;
  document.getElementById('stat-score').textContent = data.overall_score.toFixed(2);
  document.getElementById('dashboard-summary').textContent = data.summary;

  const pieCtx = document.getElementById('pie-chart');
  const barCtx = document.getElementById('bar-chart');

  if (pieChart) pieChart.destroy();
  pieChart = new Chart(pieCtx, {
    type: 'pie',
    data: {
      labels: ['Positive', 'Negative', 'Neutral'],
      datasets: [{
        data: [data.positive, data.negative, data.neutral],
        backgroundColor: ['#16A34A', '#DC2626', '#D97706']
      }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });

  if (barChart) barChart.destroy();
  barChart = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: data.word_frequency.map(w => w.word),
      datasets: [{
        label: 'Frequency',
        data: data.word_frequency.map(w => w.count),
        backgroundColor: '#9D4EDD'
      }]
    },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });
}

// ---------- Insights rendering ----------
function renderInsights(data) {
  const posPct = data.total ? Math.round((data.positive / data.total) * 100) : 0;
  document.getElementById('insight-satisfaction').textContent =
    `${posPct}% of analyzed reviews were positive. ${data.summary}`;

  const posList = document.getElementById('insight-positive');
  posList.innerHTML = data.top_positive_words.length
    ? data.top_positive_words.map(w => `<li>${escapeHtml(w)}</li>`).join('')
    : '<li>No strong positive themes found</li>';

  const negList = document.getElementById('insight-negative');
  negList.innerHTML = data.top_negative_words.length
    ? data.top_negative_words.map(w => `<li>${escapeHtml(w)}</li>`).join('')
    : '<li>No strong negative themes found</li>';

  const recList = document.getElementById('insight-recommendations');
  recList.innerHTML = data.recommendations.map(r => `<li>${escapeHtml(r)}</li>`).join('');
}

// ---------- Single-text AI Analysis ----------
document.getElementById('analyze-single-btn').addEventListener('click', async () => {
  const text = document.getElementById('analysis-input').value.trim();
  if (!text) {
    showToast('Type something to analyze first');
    return;
  }
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    if (!res.ok) throw new Error('Backend error');
    const result = await res.json();

    const resultCard = document.getElementById('analysis-result');
    resultCard.classList.remove('hidden');

    const sentimentEl = document.getElementById('res-sentiment');
    sentimentEl.textContent = result.sentiment;
    sentimentEl.className = `result-pill ${result.sentiment}`;

    document.getElementById('res-confidence').textContent = `${result.confidence}%`;
    document.getElementById('res-emotion').textContent = result.emotion;
    document.getElementById('res-keywords').textContent = result.keywords.join(', ') || '—';
    document.getElementById('res-summary').textContent = result.summary;
  } catch (err) {
    console.error(err);
    showToast('Could not reach backend — is the Flask server running?');
  }
});

// ---------- Download report as PDF ----------
document.getElementById('download-report-btn').addEventListener('click', () => {
  if (!lastBatchResult) {
    showToast('Run an analysis first');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const data = lastBatchResult;
  let y = 20;

  doc.setFontSize(16);
  doc.text('Precious Sentiment Analysis — Insights Report', 14, y); y += 12;
  doc.setFontSize(11);
  doc.text(`Total Reviews: ${data.total}`, 14, y); y += 7;
  doc.text(`Positive: ${data.positive}   Negative: ${data.negative}   Neutral: ${data.neutral}`, 14, y); y += 7;
  doc.text(`Overall Sentiment Score: ${data.overall_score.toFixed(2)}`, 14, y); y += 12;

  doc.setFontSize(13);
  doc.text('Summary', 14, y); y += 7;
  doc.setFontSize(11);
  y = wrapText(doc, data.summary, 14, y, 180);

  y += 8;
  doc.setFontSize(13);
  doc.text('Recommendations', 14, y); y += 7;
  doc.setFontSize(11);
  data.recommendations.forEach(r => { y = wrapText(doc, `• ${r}`, 14, y, 180); });

  doc.save('precious-sentiment-report.pdf');
  showToast('Report downloaded ⬇');
});

function wrapText(doc, text, x, y, maxWidth) {
  const lines = doc.splitTextToSize(text, maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * 6 + 4;
}
