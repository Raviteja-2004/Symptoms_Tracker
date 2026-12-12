const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../src/server');
const { closeDb } = require('../src/db');

describe('HealthTrack Symptom API', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = startServer(0, ':memory:');
      server.on('listening', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDb();
  });

  it('stores at least 5 symptom logs with unique timestamps and returns them sorted ascending', async () => {
    const patientId = 'patient-test-1';
    const entries = [
      { symptomDescription: 'Day 3 fatigue', severity: 6, timestamp: '2026-12-03T10:00:00.000Z' },
      { symptomDescription: 'Day 1 mild headache', severity: 3, timestamp: '2026-12-01T08:00:00.000Z' },
      { symptomDescription: 'Day 5 nausea', severity: 4, timestamp: '2026-12-05T14:30:00.000Z' },
      { symptomDescription: 'Day 2 dizziness', severity: 7, timestamp: '2026-12-02T09:15:00.000Z' },
      { symptomDescription: 'Day 4 migraine', severity: 9, timestamp: '2026-12-04T18:45:00.000Z' },
    ];

    for (const entry of entries) {
      const res = await fetch(`${baseUrl}/api/symptoms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, ...entry }),
      });
      assert.equal(res.status, 201);
      const body = await res.json();
      assert.equal(body.message, 'Symptom logged successfully.');
      assert.equal(body.data.patientId, patientId);
    }

    const getRes = await fetch(`${baseUrl}/api/symptoms/${patientId}`);
    assert.equal(getRes.status, 200);
    const getBody = await getRes.json();
    assert.equal(getBody.count, 5);

    const timestamps = getBody.logs.map((l) => l.timestamp);
    assert.deepEqual(timestamps, [
      '2026-12-01T08:00:00.000Z',
      '2026-12-02T09:15:00.000Z',
      '2026-12-03T10:00:00.000Z',
      '2026-12-04T18:45:00.000Z',
      '2026-12-05T14:30:00.000Z',
    ]);
  });

  it('rejects empty symptom description with 400', async () => {
    const res = await fetch(`${baseUrl}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId: 'patient-test-2',
        symptomDescription: '   ',
        severity: 5,
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /symptom description/i);
  });

  it('rejects severity outside 1-10 range with 400', async () => {
    for (const badSeverity of [0, 11, -2, 5.5, 'high']) {
      const res = await fetch(`${baseUrl}/api/symptoms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: 'patient-test-2',
          symptomDescription: 'Cough',
          severity: badSeverity,
        }),
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.match(body.error, /severity/i);
    }
  });

  it('computes 30-day daily average severity trends', async () => {
    const patientId = 'patient-trend-1';
    const today = new Date().toISOString().slice(0, 10);

    await fetch(`${baseUrl}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId,
        symptomDescription: 'Morning stiffness',
        severity: 4,
        timestamp: `${today}T08:00:00.000Z`,
      }),
    });

    await fetch(`${baseUrl}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId,
        symptomDescription: 'Evening stiffness',
        severity: 8,
        timestamp: `${today}T20:00:00.000Z`,
      }),
    });

    const res = await fetch(`${baseUrl}/api/symptoms/${patientId}/trends?days=30`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.trends.length, 1);
    assert.equal(body.trends[0].date, today);
    assert.equal(body.trends[0].averageSeverity, 6);
  });

  it('registers a new patient, lists patients, and rejects duplicates or empty names', async () => {
    const createRes = await fetch(`${baseUrl}/api/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'patient-reg-1',
        fullName: 'Jane Doe',
        dateOfBirth: '1992-05-14',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.data.id, 'patient-reg-1');
    assert.equal(created.data.fullName, 'Jane Doe');

    const dupRes = await fetch(`${baseUrl}/api/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'patient-reg-1', fullName: 'Jane Doe' }),
    });
    assert.equal(dupRes.status, 409);

    const emptyRes = await fetch(`${baseUrl}/api/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: '   ' }),
    });
    assert.equal(emptyRes.status, 400);

    const listRes = await fetch(`${baseUrl}/api/patients`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.ok(listBody.patients.some((p) => p.id === 'patient-reg-1'));
  });
});
