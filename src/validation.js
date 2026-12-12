/**
 * Validate symptom log submission payload.
 * @param {object} payload
 * @returns {{ valid: boolean, errors: string[], data?: object }}
 */
function validateSymptomInput(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const patientId = typeof payload.patientId === 'string' ? payload.patientId.trim() : '';
  if (!patientId) {
    errors.push('Patient ID is required and cannot be empty.');
  }

  const symptomDescription =
    typeof payload.symptomDescription === 'string' ? payload.symptomDescription.trim() : '';
  if (!symptomDescription) {
    errors.push('Symptom description is required and cannot be empty.');
  }

  const rawSeverity = payload.severity;
  const severity = Number(rawSeverity);
  if (
    rawSeverity === undefined ||
    rawSeverity === null ||
    rawSeverity === '' ||
    !Number.isInteger(severity) ||
    severity < 1 ||
    severity > 10
  ) {
    errors.push('Severity must be a whole number between 1 and 10.');
  }

  let timestamp = new Date().toISOString();
  if (payload.timestamp !== undefined && payload.timestamp !== null && payload.timestamp !== '') {
    const parsedDate = new Date(payload.timestamp);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push('Timestamp must be a valid date/time string.');
    } else {
      timestamp = parsedDate.toISOString();
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      patientId,
      symptomDescription,
      severity,
      timestamp,
    },
  };
}

/**
 * Validate patient registration payload.
 * @param {object} payload
 * @returns {{ valid: boolean, errors: string[], data?: object }}
 */
function validatePatientInput(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  if (!fullName) {
    errors.push('Full name is required and cannot be empty.');
  }

  let id = typeof payload.id === 'string' ? payload.id.trim() : '';
  if (!id && fullName) {
    const slug = fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 16);
    const suffix = Math.floor(1000 + Math.random() * 9000);
    id = `${slug || 'patient'}-${suffix}`;
  }

  const dateOfBirth =
    typeof payload.dateOfBirth === 'string' && payload.dateOfBirth.trim()
      ? payload.dateOfBirth.trim()
      : null;

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: { id, fullName, dateOfBirth },
  };
}

module.exports = { validateSymptomInput, validatePatientInput };
