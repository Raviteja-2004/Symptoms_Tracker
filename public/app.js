const patientSelect = document.getElementById('patientSelect');
const openRegisterBtn = document.getElementById('openRegisterBtn');
const registerModal = document.getElementById('registerModal');
const registerForm = document.getElementById('registerForm');
const closeRegisterBtn = document.getElementById('closeRegisterBtn');
const cancelRegisterBtn = document.getElementById('cancelRegisterBtn');
const regFullNameInput = document.getElementById('regFullName');
const regPatientIdInput = document.getElementById('regPatientId');
const regDobInput = document.getElementById('regDob');
const registerFeedback = document.getElementById('registerFeedback');
const registerSubmitBtn = document.getElementById('registerSubmitBtn');

const symptomForm = document.getElementById('symptomForm');
const descriptionInput = document.getElementById('symptomDescription');
const severityInput = document.getElementById('severity');
const severityValueEl = document.getElementById('severityValue');
const timestampInput = document.getElementById('timestamp');
const feedbackBanner = document.getElementById('feedbackBanner');
const submitBtn = document.getElementById('submitBtn');
const symptomTableBody = document.getElementById('symptomTableBody');
const logCountBadge = document.getElementById('logCountBadge');
const avgBadge = document.getElementById('avgBadge');
const trendChartCanvas = document.getElementById('trendChart');
const chartEmptyEl = document.getElementById('chartEmpty');

function getSeverityClass(severity) {
  if (severity <= 3) return 'severity-low';
  if (severity <= 7) return 'severity-mid';
  return 'severity-high';
}

function updateSeverityDisplay() {
  const val = Number(severityInput.value);
  severityValueEl.textContent = `${val} / 10`;
  severityValueEl.className = `severity-pill ${getSeverityClass(val)}`;
}

function showFeedback(message, type) {
  feedbackBanner.textContent = message;
  feedbackBanner.className = `feedback ${type}`;
}

function clearFeedback() {
  feedbackBanner.textContent = '';
  feedbackBanner.className = 'feedback hidden';
}

function formatTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderTable(logs) {
  logCountBadge.textContent = `${logs.length} ${logs.length === 1 ? 'entry' : 'entries'}`;

  if (logs.length === 0) {
    symptomTableBody.innerHTML =
      '<tr><td colspan="3" class="empty-cell">No symptoms logged yet for this patient.</td></tr>';
    return;
  }

  // API returns logs sorted ascending by timestamp, so latest entries appear at the bottom.
  symptomTableBody.innerHTML = logs
    .map((log) => {
      const pillClass = getSeverityClass(log.severity);
      return `
        <tr>
          <td>${escapeHtml(formatTimestamp(log.timestamp))}</td>
          <td>${escapeHtml(log.symptomDescription)}</td>
          <td><span class="severity-pill ${pillClass}">${log.severity} / 10</span></td>
        </tr>
      `;
    })
    .join('');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderTrendChart(trends) {
  const ctx = trendChartCanvas.getContext('2d');
  const width = trendChartCanvas.width;
  const height = trendChartCanvas.height;
  ctx.clearRect(0, 0, width, height);

  if (!trends || trends.length === 0) {
    trendChartCanvas.classList.add('hidden');
    chartEmptyEl.classList.remove('hidden');
    avgBadge.textContent = 'Avg: —';
    return;
  }

  trendChartCanvas.classList.remove('hidden');
  chartEmptyEl.classList.add('hidden');

  const overallAvg =
    trends.reduce((sum, item) => sum + Number(item.averageSeverity), 0) / trends.length;
  avgBadge.textContent = `Avg: ${overallAvg.toFixed(1)} / 10`;

  const pad = { top: 20, right: 24, bottom: 36, left: 40 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Horizontal grid lines (severity 2, 4, 6, 8, 10)
  ctx.strokeStyle = '#e5edf4';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5a6b7c';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let sev = 2; sev <= 10; sev += 2) {
    const y = pad.top + plotH - ((sev - 1) / 9) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.fillText(String(sev), pad.left - 8, y);
  }

  // Axes
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + plotH);
  ctx.lineTo(width - pad.right, pad.top + plotH);
  ctx.stroke();

  const points = trends.map((item, idx) => {
    const x =
      trends.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (trends.length - 1)) * plotW;
    const y = pad.top + plotH - ((Number(item.averageSeverity) - 1) / 9) * plotH;
    return { x, y, date: item.date, value: Number(item.averageSeverity) };
  });

  // Line
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  points.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();

  // Points & X-axis labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  points.forEach((pt, idx) => {
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();

    if (idx % labelStep === 0 || idx === points.length - 1) {
      ctx.fillStyle = '#5a6b7c';
      ctx.fillText(pt.date.slice(5), pt.x, pad.top + plotH + 10);
    }
  });
}

async function loadPatients(selectId = null) {
  try {
    const res = await fetch('/api/patients');
    if (!res.ok) throw new Error('Failed to load patients.');
    const data = await res.json();
    const patients = data.patients || [];

    if (patients.length === 0) {
      patientSelect.innerHTML = '<option value="">No patients registered</option>';
      renderTable([]);
      renderTrendChart([]);
      return;
    }

    patientSelect.innerHTML = patients
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.fullName)} (${escapeHtml(p.id)})</option>`)
      .join('');

    if (selectId && patients.some((p) => p.id === selectId)) {
      patientSelect.value = selectId;
    }

    await loadPatientData();
  } catch (err) {
    showFeedback(err.message || 'Unable to load patient list.', 'error');
  }
}

async function loadPatientData() {
  const patientId = patientSelect.value.trim();
  if (!patientId) {
    renderTable([]);
    renderTrendChart([]);
    return;
  }

  try {
    const [logsRes, trendsRes] = await Promise.all([
      fetch(`/api/symptoms/${encodeURIComponent(patientId)}`),
      fetch(`/api/symptoms/${encodeURIComponent(patientId)}/trends?days=30`),
    ]);

    if (!logsRes.ok) {
      const errData = await logsRes.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to load symptom logs.');
    }

    const logsData = await logsRes.json();
    renderTable(logsData.logs || []);

    if (trendsRes.ok) {
      const trendsData = await trendsRes.json();
      renderTrendChart(trendsData.trends || []);
    }
  } catch (err) {
    showFeedback(
      err.message || 'Network error: Unable to reach the server.',
      'error'
    );
  }
}

symptomForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFeedback();

  const patientId = patientSelect.value.trim();
  const symptomDescription = descriptionInput.value.trim();
  const severity = Number(severityInput.value);
  const rawTimestamp = timestampInput.value;

  if (!patientId) {
    showFeedback('Please register or select a patient first.', 'error');
    return;
  }

  if (!symptomDescription) {
    showFeedback('Please enter a symptom description before submitting.', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting...';

  try {
    const payload = {
      patientId,
      symptomDescription,
      severity,
      ...(rawTimestamp ? { timestamp: new Date(rawTimestamp).toISOString() } : {}),
    };

    const response = await fetch('/api/symptoms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || `Server error (${response.status})`);
    }

    descriptionInput.value = '';
    timestampInput.value = '';
    severityInput.value = '5';
    updateSeverityDisplay();

    showFeedback(result.message || 'Symptom logged successfully.', 'success');
    await loadPatientData();
  } catch (err) {
    showFeedback(
      err.message || 'Network error: Could not submit symptom log.',
      'error'
    );
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Symptom Log';
  }
});

function openRegisterModal() {
  registerFeedback.className = 'feedback hidden';
  registerFeedback.textContent = '';
  registerForm.reset();
  registerModal.showModal();
}

function closeRegisterModal() {
  registerModal.close();
}

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  registerFeedback.className = 'feedback hidden';

  const fullName = regFullNameInput.value.trim();
  const id = regPatientIdInput.value.trim();
  const dateOfBirth = regDobInput.value;

  if (!fullName) {
    registerFeedback.textContent = 'Full name is required.';
    registerFeedback.className = 'feedback error';
    return;
  }

  registerSubmitBtn.disabled = true;
  registerSubmitBtn.textContent = 'Creating...';

  try {
    const res = await fetch('/api/patients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        ...(id ? { id } : {}),
        ...(dateOfBirth ? { dateOfBirth } : {}),
      }),
    });

    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(result.error || `Server error (${res.status})`);
    }

    closeRegisterModal();
    showFeedback(`Registered ${result.data.fullName} (${result.data.id}).`, 'success');
    await loadPatients(result.data.id);
  } catch (err) {
    registerFeedback.textContent = err.message || 'Network error: Could not register patient.';
    registerFeedback.className = 'feedback error';
  } finally {
    registerSubmitBtn.disabled = false;
    registerSubmitBtn.textContent = 'Create Patient';
  }
});

severityInput.addEventListener('input', updateSeverityDisplay);
patientSelect.addEventListener('change', loadPatientData);
openRegisterBtn.addEventListener('click', openRegisterModal);
closeRegisterBtn.addEventListener('click', closeRegisterModal);
cancelRegisterBtn.addEventListener('click', closeRegisterModal);

updateSeverityDisplay();
loadPatients();
