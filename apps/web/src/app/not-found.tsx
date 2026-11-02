import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h2>404 — Page Not Found</h2>
      <p>The requested page could not be located on SchoolRide.</p>
      <Link href="/">Return to Dashboard</Link>
    </div>
  );
}
