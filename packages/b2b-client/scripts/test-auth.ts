#!/usr/bin/env tsx

import { createB2BAuthClient } from '../src/index';

async function testAuthClient() {
  console.log('🧪 Testing B2B Auth Client with live API...\n');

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
    // Create auth client
    const authClient = createB2BAuthClient({
      storeHash,
      b2bApiToken,
      channelId,
    });

    console.log('🔄 Exchanging customer token for B2B JWT...');
    
    // Exchange token
    const result = await authClient.exchangeToken({
      customerId,
      customerAccessToken: customerToken,
    });

    if (result.success) {
      console.log('✅ Token exchange successful!');
      console.log(`  JWT Token: ${result.jwtToken ? result.jwtToken.substring(0, 30) + '...' : 'N/A'}`);
      console.log(`  Expires At: ${result.expiresAt || 'N/A'}`);
      
      // Decode JWT payload (without verification, just for display)
      if (result.jwtToken) {
        const jwtParts = result.jwtToken.split('.');
        if (jwtParts.length === 3) {
          const payload = JSON.parse(Buffer.from(jwtParts[1], 'base64').toString());
          console.log('\n📦 JWT Payload:');
          console.log(JSON.stringify(payload, null, 2));
        }
      }
    } else {
      console.error('❌ Token exchange failed:');
      console.error(`  Error Code: ${result.error.code}`);
      console.error(`  Message: ${result.error.message}`);
      if (result.error.originalResponse) {
        console.error(`  Response: ${result.error.originalResponse}`);
      }
      process.exit(1);
    }

    // Test with invalid customer ID
    console.log('\n🧪 Testing with non-B2B customer (should fail gracefully)...');
    const invalidResult = await authClient.exchangeToken({
      customerId: '99999',
      customerAccessToken: customerToken,
    });

    if (!invalidResult.success) {
      console.log('✅ Correctly handled non-B2B customer:');
      console.log(`  Error Code: ${invalidResult.error.code}`);
      console.log(`  Message: ${invalidResult.error.message}`);
    } else {
      console.error('❌ Unexpected success with invalid customer ID');
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error);
    process.exit(1);
  }

  console.log('\n✨ All auth client tests completed successfully!');
}

testAuthClient().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});