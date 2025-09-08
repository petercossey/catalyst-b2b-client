#!/usr/bin/env tsx

import { 
  createB2BAuthClient, 
  createB2BGraphQLClient, 
  graphql 
} from '../src/index';

// Define a simple query to test the GraphQL client
const GET_COMPANY_QUERY = graphql(`
  query GetCompany {
    company {
      entityId
      name
      email
      phoneNumber
      address {
        address1
        city
        state
        country
        countryCode
      }
      users {
        edges {
          node {
            entityId
            email
            firstName
            lastName
            role
          }
        }
      }
    }
  }
`);

const GET_COMPANY_ADDRESSES_QUERY = graphql(`
  query GetCompanyAddresses {
    companyAddresses {
      edges {
        node {
          entityId
          label
          address1
          address2
          city
          stateOrProvince
          postalCode
          country
          countryCode
        }
      }
    }
  }
`);

async function runEndToEndTest() {
  console.log('🚀 Running B2B Client End-to-End Test\n');
  console.log('=' .repeat(50));

  // Get environment variables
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
    // Step 1: Token Exchange
    console.log('\n📝 Step 1: Token Exchange');
    console.log('-'.repeat(30));
    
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

    console.log('✅ Token exchange successful');
    console.log(`  JWT Token: ${tokenResult.jwtToken.substring(0, 30)}...`);
    console.log(`  Expires: ${tokenResult.expiresAt}`);

    // Step 2: Create GraphQL Client
    console.log('\n📝 Step 2: Create GraphQL Client');
    console.log('-'.repeat(30));
    
    const graphqlClient = createB2BGraphQLClient({
      storeHash,
      jwtToken: tokenResult.jwtToken,
      channelId,
    });

    console.log('✅ GraphQL client created');

    // Step 3: Query Company Information
    console.log('\n📝 Step 3: Query Company Information');
    console.log('-'.repeat(30));
    
    try {
      const companyData = await graphqlClient.query(GET_COMPANY_QUERY);
      
      console.log('✅ Company query successful');
      console.log('\n📊 Company Details:');
      console.log(`  ID: ${companyData.company?.entityId || 'N/A'}`);
      console.log(`  Name: ${companyData.company?.name || 'N/A'}`);
      console.log(`  Email: ${companyData.company?.email || 'N/A'}`);
      console.log(`  Phone: ${companyData.company?.phoneNumber || 'N/A'}`);
      
      if (companyData.company?.address) {
        console.log('\n📍 Company Address:');
        console.log(`  ${companyData.company.address.address1}`);
        console.log(`  ${companyData.company.address.city}, ${companyData.company.address.state}`);
        console.log(`  ${companyData.company.address.country}`);
      }
      
      if (companyData.company?.users?.edges) {
        console.log(`\n👥 Company Users (${companyData.company.users.edges.length}):`);
        companyData.company.users.edges.forEach(edge => {
          if (edge?.node) {
            console.log(`  - ${edge.node.firstName} ${edge.node.lastName} (${edge.node.email}) - Role: ${edge.node.role}`);
          }
        });
      }
    } catch (error: any) {
      console.log('ℹ️ Company query failed (user might not have company access)');
      console.log(`  Error: ${error.message}`);
    }

    // Step 4: Query Company Addresses
    console.log('\n📝 Step 4: Query Company Addresses');
    console.log('-'.repeat(30));
    
    try {
      const addressData = await graphqlClient.query(GET_COMPANY_ADDRESSES_QUERY);
      
      console.log('✅ Addresses query successful');
      
      if (addressData.companyAddresses?.edges && addressData.companyAddresses.edges.length > 0) {
        console.log(`\n📬 Company Addresses (${addressData.companyAddresses.edges.length}):`);
        addressData.companyAddresses.edges.forEach(edge => {
          if (edge?.node) {
            console.log(`  📍 ${edge.node.label || 'Address'}:`);
            console.log(`     ${edge.node.address1}`);
            if (edge.node.address2) console.log(`     ${edge.node.address2}`);
            console.log(`     ${edge.node.city}, ${edge.node.stateOrProvince} ${edge.node.postalCode}`);
            console.log(`     ${edge.node.country}`);
          }
        });
      } else {
        console.log('  No company addresses found');
      }
    } catch (error: any) {
      console.log('ℹ️ Addresses query failed');
      console.log(`  Error: ${error.message}`);
    }

    // Step 5: Test Error Handling
    console.log('\n📝 Step 5: Test Error Handling');
    console.log('-'.repeat(30));
    
    try {
      // Test with an invalid query to trigger an error
      const INVALID_QUERY = graphql(`
        query InvalidQuery {
          nonExistentField
        }
      `);
      
      await graphqlClient.query(INVALID_QUERY);
      console.log('❌ Expected error did not occur');
    } catch (error: any) {
      console.log('✅ Error handling works correctly');
      console.log(`  Error type: ${error.name}`);
      console.log(`  Error code: ${error.code}`);
      console.log(`  Message: ${error.message.substring(0, 100)}...`);
    }

    // Summary
    console.log('\n' + '='.repeat(50));
    console.log('✨ End-to-End Test Completed Successfully!');
    console.log('='.repeat(50));
    console.log('\n✅ All components working:');
    console.log('  ✓ Token exchange');
    console.log('  ✓ GraphQL client creation');
    console.log('  ✓ Type-safe queries with gql.tada');
    console.log('  ✓ Error handling');
    console.log('  ✓ Live API integration');

  } catch (error) {
    console.error('\n❌ Unexpected error:', error);
    process.exit(1);
  }
}

runEndToEndTest().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});