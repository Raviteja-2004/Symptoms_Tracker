const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

let dbInstance = null;

/**
 * Initialize the SQLite database and ensure the symptom_logs table exists.
 * @param {string} [dbPath] - Path to SQLite file or ':memory:' for tests.
 * @returns {DatabaseSync}
 */
function initDb(dbPath = path.join(__dirname, '..', 'data', 'healthtrack.db')) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  dbInstance = new DatabaseSync(dbPath);
  dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      date_of_birth TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS symptom_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT NOT NULL,
      symptom_description TEXT NOT NULL,
      severity INTEGER NOT NULL CHECK (severity >= 1 AND severity <= 10),
      timestamp TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_symptom_logs_patient_timestamp
      ON symptom_logs (patient_id, timestamp);
  `);

  return dbInstance;
}

function getDb() {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Insert a new symptom log entry.
 */
function createSymptomLog({ patientId, symptomDescription, severity, timestamp }) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO symptom_logs (patient_id, symptom_description, severity, timestamp)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(patientId, symptomDescription, severity, timestamp);

  const selectStmt = db.prepare(`
    SELECT id, patient_id AS patientId, symptom_description AS symptomDescription, severity, timestamp
    FROM symptom_logs
    WHERE id = ?
  `);
  return selectStmt.get(result.lastInsertRowid);
}

/**
 * Retrieve all symptom logs for a patient sorted in ascending order by timestamp.
 */
function getSymptomLogsByPatient(patientId) {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, patient_id AS patientId, symptom_description AS symptomDescription, severity, timestamp
    FROM symptom_logs
    WHERE patient_id = ?
    ORDER BY datetime(timestamp) ASC, id ASC
  `);
  return stmt.all(patientId);
}

/**
 * Compute daily average severity for a patient over the last N days.
 */
function getDailySeverityTrends(patientId, days = 30) {
  const db = getDb();
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const stmt = db.prepare(`
    SELECT
      substr(timestamp, 1, 10) AS date,
      ROUND(AVG(severity), 2) AS averageSeverity,
      COUNT(*) AS entryCount
    FROM symptom_logs
    WHERE patient_id = ?
      AND datetime(timestamp) >= datetime(?)
    GROUP BY substr(timestamp, 1, 10)
    ORDER BY date ASC
  `);
  return stmt.all(patientId, cutoff);
}

function registerPatient({ id, fullName, dateOfBirth = null }) {
  const db = getDb();
  const createdAt = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO patients (id, full_name, date_of_birth, created_at)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(id, fullName, dateOfBirth, createdAt);
  return getPatientById(id);
}

function getPatientById(id) {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, full_name AS fullName, date_of_birth AS dateOfBirth, created_at AS createdAt
    FROM patients
    WHERE id = ?
  `);
  return stmt.get(id);
}

function getPatients() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT id, full_name AS fullName, date_of_birth AS dateOfBirth, created_at AS createdAt
    FROM patients
    ORDER BY datetime(created_at) ASC
  `);
  return stmt.all();
}

module.exports = {
  initDb,
  getDb,
  closeDb,
  registerPatient,
  getPatientById,
  getPatients,
  createSymptomLog,
  getSymptomLogsByPatient,
  getDailySeverityTrends,
};
