import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('Admin Vehicle Compliance & Grounding Logic', () => {
  function computeGroundingStatus(vehicle, documents, referenceDate = new Date()) {
    const expiredDocs = documents.filter((doc) => {
      const expiry = new Date(doc.expiryDate);
      return expiry <= referenceDate;
    });

    const isGrounded = expiredDocs.length > 0;
    const reasons = expiredDocs.map((d) => `${d.documentType} expired on ${d.expiryDate}`);

    return {
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      isGrounded,
      groundingReason: isGrounded ? reasons.join('; ') : null,
      expiredDocumentsCount: expiredDocs.length,
    };
  }

  test('1. Valid Vehicle: Future expiration dates allow dispatch authorization', () => {
    const vehicle = { id: 'v-1', plateNumber: 'TS09UA1001' };
    const documents = [
      { documentType: 'FITNESS_CERTIFICATE', expiryDate: '2028-10-15' },
      { documentType: 'INSURANCE', expiryDate: '2028-04-10' },
      { documentType: 'POLLUTION_PUC', expiryDate: '2027-12-30' },
    ];

    const status = computeGroundingStatus(vehicle, documents, new Date('2026-11-02'));
    assert.equal(status.isGrounded, false);
    assert.equal(status.groundingReason, null);
    assert.equal(status.expiredDocumentsCount, 0);
  });

  test('2. Expired Fitness Certificate: Automatically triggers grounding', () => {
    const vehicle = { id: 'v-2', plateNumber: 'TS09UA1002' };
    const documents = [
      { documentType: 'FITNESS_CERTIFICATE', expiryDate: '2026-10-25' }, // Expired
      { documentType: 'INSURANCE', expiryDate: '2028-04-10' },
    ];

    const status = computeGroundingStatus(vehicle, documents, new Date('2026-11-02'));
    assert.equal(status.isGrounded, true);
    assert.ok(status.groundingReason.includes('FITNESS_CERTIFICATE expired'));
    assert.equal(status.expiredDocumentsCount, 1);
  });

  test('3. Document Renewal: Updating expiry date lifts grounding lock', () => {
    const vehicle = { id: 'v-2', plateNumber: 'TS09UA1002' };
    const initialDocuments = [
      { documentType: 'FITNESS_CERTIFICATE', expiryDate: '2026-10-25' },
    ];

    const beforeStatus = computeGroundingStatus(vehicle, initialDocuments, new Date('2026-11-02'));
    assert.equal(beforeStatus.isGrounded, true);

    // Renew FC with 1 year extension
    const renewedDocuments = [
      { documentType: 'FITNESS_CERTIFICATE', expiryDate: '2027-10-25' },
    ];

    const afterStatus = computeGroundingStatus(vehicle, renewedDocuments, new Date('2026-11-02'));
    assert.equal(afterStatus.isGrounded, false);
    assert.equal(afterStatus.groundingReason, null);
  });
});
