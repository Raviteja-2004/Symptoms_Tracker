const path = require('node:path');
const express = require('express');
const {
  initDb,
  registerPatient,
  getPatientById,
  getPatients,
  createSymptomLog,
  getSymptomLogsByPatient,
  getDailySeverityTrends,
} = require('./db');
const { validateSymptomInput, validatePatientInput } = require('./validation');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/patients', (_req, res) => {
  try {
    const patients = getPatients();
    return res.json({ patients });
  } catch (err) {
    console.error('Failed to list patients:', err);
    return res.status(500).json({ error: 'Failed to retrieve patients.' });
  }
});

app.post('/api/patients', (req, res) => {
  const validation = validatePatientInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: validation.errors[0],
      details: validation.errors,
    });
  }

  try {
    if (getPatientById(validation.data.id)) {
      return res.status(409).json({ error: 'A patient with this ID already exists.' });
    }
    const created = registerPatient(validation.data);
    return res.status(201).json({
      message: 'Patient registered successfully.',
      data: created,
    });
  } catch (err) {
    console.error('Failed to register patient:', err);
    return res.status(500).json({ error: 'Failed to register patient.' });
  }
});

app.post('/api/symptoms', (req, res) => {
  const validation = validateSymptomInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: validation.errors[0],
      details: validation.errors,
    });
  }

  try {
    const created = createSymptomLog(validation.data);
    return res.status(201).json({
      message: 'Symptom logged successfully.',
      data: created,
    });
  } catch (err) {
    console.error('Failed to create symptom log:', err);
    return res.status(500).json({ error: 'Failed to save symptom log.' });
  }
});

app.get('/api/symptoms/:patientId', (req, res) => {
  const patientId = (req.params.patientId || '').trim();
  if (!patientId) {
    return res.status(400).json({ error: 'Patient ID is required.' });
  }

  try {
    const logs = getSymptomLogsByPatient(patientId);
    return res.json({
      patientId,
      count: logs.length,
      logs,
    });
  } catch (err) {
    console.error('Failed to fetch symptom logs:', err);
    return res.status(500).json({ error: 'Failed to retrieve symptom logs.' });
  }
});

app.get('/api/symptoms/:patientId/trends', (req, res) => {
  const patientId = (req.params.patientId || '').trim();
  if (!patientId) {
    return res.status(400).json({ error: 'Patient ID is required.' });
  }

  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);

  try {
    const trends = getDailySeverityTrends(patientId, days);
    return res.json({
      patientId,
      days,
      trends,
    });
  } catch (err) {
    console.error('Failed to fetch symptom trends:', err);
    return res.status(500).json({ error: 'Failed to retrieve symptom trends.' });
  }
});

// Handle malformed JSON payloads cleanly
app.use((err, _req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  return next(err);
});

function startServer(port = PORT, dbPath) {
  initDb(dbPath);
  return app.listen(port, () => {
    console.log(`HealthTrack server running at http://localhost:${port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
