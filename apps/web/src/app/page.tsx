import React from 'react';
import type { TOCCSummaryMetrics, Role } from '@schoolride/types';
import { IndianPhoneNumberSchema } from '@schoolride/validators';

export default function HomePage() {
  const mockMetrics: TOCCSummaryMetrics = {
    totalScheduledTrips: 18,
    activeTripsCount: 16,
    notStartedDelayedCount: 1,
    delayedInTransitCount: 1,
    gpsDisconnectedCount: 0,
    activeEmergenciesCount: 0,
  };

  const samplePhoneValidation = IndianPhoneNumberSchema.safeParse('+919876543210');
  const allowedRoles: Role[] = ['SCHOOL_ADMIN', 'DISPATCHER', 'SUPER_ADMIN'];

  return (
    <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: '1.5rem', marginBottom: '2rem' }}>
        <h1 style={{ color: '#111827', fontSize: '1.875rem', fontWeight: 700, margin: 0 }}>
          SchoolRide — Transport Operations Control Centre
        </h1>
        <p style={{ color: '#4b5563', marginTop: '0.5rem' }}>
          Phase 0 Initialized — Monorepo &amp; Shared Contracts Active
        </p>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>Active Trips</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{mockMetrics.activeTripsCount}</div>
        </div>
        <div style={{ padding: '1rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>Total Scheduled</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>{mockMetrics.totalScheduledTrips}</div>
        </div>
        <div style={{ padding: '1rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>Delayed Vehicles</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{mockMetrics.delayedInTransitCount}</div>
        </div>
        <div style={{ padding: '1rem', backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>GPS Disconnected</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{mockMetrics.gpsDisconnectedCount}</div>
        </div>
      </section>

      <section style={{ padding: '1.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px' }}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#1e40af', marginTop: 0 }}>
          Shared Contracts Verification
        </h2>
        <p style={{ margin: '0.5rem 0', color: '#1e3a8a' }}>
          Validator Sample (+919876543210): <strong>{samplePhoneValidation.success ? 'VALID' : 'INVALID'}</strong>
        </p>
        <p style={{ margin: '0.5rem 0', color: '#1e3a8a' }}>
          Authorized Web Roles: <code>{allowedRoles.join(', ')}</code>
        </p>
      </section>
    </main>
  );
}
