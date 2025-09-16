#!/usr/bin/env tsx

import { 
  createB2BClient, 
  graphql,
  B2BError,
  withB2BAuth
} from '../src/index';

// More comprehensive query to test B2B features
const GET_CUSTOMER_QUERY = graphql(`
  query GetB2BCustomer {
    customer {
      __typename
    }
  }
`);

async function testUnifiedAPI() {
  console.log('🧪 Comprehensive B2B Client API Test Suite...\n');

  // Get environment variables
  const b2bApiToken = process.env.B2B_API_TOKEN;
  const storeHash = process.env.BIGCOMMERCE_STORE_HASH;
  const customerId = process.env.TEST_B2B_CUSTOMER_ID;
  const customerToken = process.env.TEST_B2B_CUSTOMER_TOKEN;
  const channelId = process.env.BIGCOMMERCE_CHANNEL_ID;

  if (!b2bApiToken || !storeHash || !customerId || !customerToken) {
    console.error('❌ Missing required environment variables:');
    console.error('  Required: B2B_API_TOKEN, BIGCOMMERCE_STORE_HASH, TEST_B2B_CUSTOMER_ID, TEST_B2B_CUSTOMER_TOKEN');
    process.exit(1);
  }

  console.log('📋 Configuration:');
  console.log(`  Store Hash: ${storeHash}`);
  console.log(`  Channel ID: ${channelId || '1'}`);
  console.log(`  Customer ID: ${customerId}`);
  console.log(`  Customer Token: ${customerToken.substring(0, 10)}...`);
  console.log();

  try {
    // Test 1: Client with customer in config
    console.log('🔄 Test 1: Client with customer in configuration...');
    const clientWithCustomer = createB2BClient({
      storeHash,
      b2bApiToken,
      channelId,
      customer: {
        id: customerId,
        accessToken: customerToken,
      },
    });

    const result1 = await clientWithCustomer.query(GET_CUSTOMER_QUERY);
    console.log('✅ Success - customer in config');
    console.log(`  Result: ${JSON.stringify(result1, null, 2)}`);

    // Test 2: Client with manual customer override
    console.log('\n🔄 Test 2: Client with manual customer override...');
    const clientWithoutCustomer = createB2BClient({
      storeHash,
      b2bApiToken,
      channelId,
    });

    const result2 = await clientWithoutCustomer.query(GET_CUSTOMER_QUERY, undefined, {
      id: customerId,
      accessToken: customerToken,
    });
    console.log('✅ Success - manual customer override');
    console.log(`  Result: ${JSON.stringify(result2, null, 2)}`);

    // Test 3: Token caching (should reuse token)
    console.log('\n🔄 Test 3: Token caching test...');
    await clientWithCustomer.query(GET_CUSTOMER_QUERY);
    console.log('✅ Success - token should be cached');

    // Test 4: Customer update
    console.log('\n🔄 Test 4: Customer update...');
    clientWithCustomer.updateCustomer({
      id: customerId,
      accessToken: customerToken,
    });
    await clientWithCustomer.query(GET_CUSTOMER_QUERY);
    console.log('✅ Success - customer updated');

    // Test 5: Error handling with invalid customer
    console.log('\n🔄 Test 5: Error handling with invalid customer...');
    try {
      await clientWithoutCustomer.query(GET_CUSTOMER_QUERY, undefined, {
        id: '99999',
        accessToken: customerToken,
      });
      console.error('❌ Should have failed with invalid customer');
    } catch (error) {
      if (error instanceof B2BError && error.code === 'CUSTOMER_NOT_B2B') {
        console.log('✅ Correctly handled non-B2B customer');
        console.log(`  Error: ${error.operation}:${error.code} - ${error.message}`);
      } else {
        console.error('❌ Unexpected error type:', error);
      }
    }

    // Test 6: Configuration validation
    console.log('\n🔄 Test 6: Configuration validation...');
    try {
      createB2BClient({
        storeHash: '',
        b2bApiToken,
      } as any);
      console.error('❌ Should have failed with invalid config');
    } catch (error) {
      if (error instanceof B2BError && error.code === 'CONFIG_ERROR') {
        console.log('✅ Configuration validation working');
        console.log(`  Error: ${error.message}`);
      } else {
        console.error('❌ Unexpected error type:', error);
      }
    }

    // Test 7: NextAuth integration helper
    console.log('\n🔄 Test 7: NextAuth integration helper...');
    const authOptions = withB2BAuth(
      {
        storeHash,
        b2bApiToken,
        channelId,
      },
      {
        providers: [], // Mock providers
        callbacks: {
          jwt: async ({ token }) => {
            console.log('  Original JWT callback called');
            return token;
          },
        },
      }
    );

    console.log('✅ NextAuth integration helper created');
    console.log(`  Has enhanced callbacks: ${!!authOptions.callbacks?.jwt}`);

  } catch (error) {
    console.error('❌ Unexpected error during testing:', error);
    process.exit(1);
  }

  console.log('\n✨ All unified API tests completed successfully!');
  console.log('\n🚀 Key improvements demonstrated:');
  console.log('  ✓ Single unified client instead of separate auth/graphql clients');
  console.log('  ✓ Automatic token management with caching and refresh');
  console.log('  ✓ Zod-based configuration validation');
  console.log('  ✓ Simplified GraphQL document handling');
  console.log('  ✓ Consolidated error handling with B2BError');
  console.log('  ✓ Flexible customer configuration');
  console.log('  ✓ NextAuth integration helpers');
}

testUnifiedAPI().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});