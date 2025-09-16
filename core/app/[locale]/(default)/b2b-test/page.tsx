import { Suspense } from 'react';

import { B2BCustomerInfo } from '~/components/b2b-customer-info';
import { isB2BCustomer, isB2BEnabled } from '~/lib/b2b';

export const metadata = {
  title: 'B2B Integration Test',
  description: 'Test page for B2B Edition integration',
};

async function B2BStatus() {
  const b2bEnabled = isB2BEnabled();
  const isB2B = await isB2BCustomer();

  return (
    <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-xl font-bold">B2B Integration Status</h2>
      <dl className="space-y-2">
        <div className="flex gap-2">
          <dt className="font-medium">B2B Edition Enabled:</dt>
          <dd>
            <span
              className={`inline-flex rounded px-2 py-1 text-xs font-semibold ${
                b2bEnabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
              }`}
            >
              {b2bEnabled ? 'Yes' : 'No'}
            </span>
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-medium">Current User is B2B:</dt>
          <dd>
            <span
              className={`inline-flex rounded px-2 py-1 text-xs font-semibold ${
                isB2B ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
              }`}
            >
              {isB2B ? 'Yes' : 'No'}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

export default function B2BTestPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">B2B Edition Integration Test</h1>

      <Suspense fallback={<div>Loading B2B status...</div>}>
        <B2BStatus />
      </Suspense>

      <Suspense fallback={<div>Loading B2B customer info...</div>}>
        <B2BCustomerInfo />
      </Suspense>

      <div className="mt-8 rounded-lg border border-blue-200 bg-blue-50 p-4">
        <h3 className="mb-2 font-semibold text-blue-900">Integration Notes:</h3>
        <ul className="list-inside list-disc space-y-1 text-sm text-blue-800">
          <li>B2B Edition must be enabled via the B2B_EDITION_ENABLED environment variable</li>
          <li>A valid B2B_API_TOKEN must be configured</li>
          <li>The user must be logged in as a B2B-enabled customer</li>
          <li>Token exchange happens automatically during login</li>
          <li>B2B data is fetched server-side for optimal performance</li>
        </ul>
      </div>
    </div>
  );
}
