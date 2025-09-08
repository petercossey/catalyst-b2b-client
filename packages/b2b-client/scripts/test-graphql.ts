#!/usr/bin/env tsx

import { 
  createB2BAuthClient, 
  createB2BGraphQLClient, 
  graphql 
} from '../src/index';

// Test with the simplest possible query
const INTROSPECTION_QUERY = graphql(`
  query SimpleTest {
    __typename
  }
`);

async function testGraphQL() {
  console.log('🧪 Testing B2B GraphQL Client\n');

  const b2bApiToken = process.env.B2B_API_TOKEN;
  const storeHash = process.env.BIGCOMMERCE_STORE_HASH;
  const customerId = process.env.TEST_B2B_CUSTOMER_ID;
  const customerToken = process.env.TEST_B2B_CUSTOMER_TOKEN;
  const channelId = process.env.BIGCOMMERCE_CHANNEL_ID;

  if (!b2bApiToken || !storeHash || !customerId || !customerToken) {
    console.error('❌ Missing required environment variables');
    process.exit(1);
  }

  try {
    // Get JWT token
    const authClient = createB2BAuthClient({
      storeHash,
      b2bApiToken,
      channelId,
    });

    const tokenResult = await authClient.exchangeToken({
      customerId,
      customerAccessToken: customerToken,
    });

    if (!tokenResult.success) {
      console.error('❌ Token exchange failed:', tokenResult.error.message);
      process.exit(1);
    }

    console.log('✅ Got JWT token');
    console.log(`Token: ${tokenResult.jwtToken.substring(0, 50)}...`);

    // Create GraphQL client
    const graphqlClient = createB2BGraphQLClient({
      storeHash,
      jwtToken: tokenResult.jwtToken,
      channelId,
    });

    // Test with raw fetch first
    console.log('\n📝 Testing with raw fetch...');
    const response = await fetch('https://api-b2b.bigcommerce.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenResult.jwtToken}`,
        'X-Store-Hash': storeHash,
        'X-Channel-Id': channelId || '1',
      },
      body: JSON.stringify({
        query: '{ __typename }',
      }),
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response headers:`, Object.fromEntries(response.headers.entries()));
    
    const responseText = await response.text();
    console.log('Response body:', responseText);

    // Now test with our client
    console.log('\n📝 Testing with GraphQL client...');
    try {
      const result = await graphqlClient.query(INTROSPECTION_QUERY);
      console.log('✅ Query successful:', result);
    } catch (error: any) {
      console.error('❌ Query failed:', error.message);
      if (error.graphqlErrors) {
        console.error('GraphQL errors:', error.graphqlErrors);
      }
    }

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

testGraphQL().catch(console.error);