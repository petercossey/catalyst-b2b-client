#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

async function fetchB2BSchema() {
  console.log('🔄 Fetching B2B GraphQL schema...');

  const b2bApiToken = process.env.B2B_API_TOKEN;
  const storeHash = process.env.BIGCOMMERCE_STORE_HASH;
  const channelId = process.env.BIGCOMMERCE_CHANNEL_ID || '1';

  if (!b2bApiToken || !storeHash) {
    console.error('❌ Missing required environment variables: B2B_API_TOKEN, BIGCOMMERCE_STORE_HASH');
    process.exit(1);
  }

  // First, we need to get a JWT token to access the GraphQL endpoint
  console.log('🔑 Getting JWT token for schema introspection...');
  
  // For schema introspection, we'll use the API token directly in headers
  const introspectionQuery = `
    query IntrospectionQuery {
      __schema {
        queryType { name }
        mutationType { name }
        subscriptionType { name }
        types {
          ...FullType
        }
        directives {
          name
          description
          locations
          args {
            ...InputValue
          }
        }
      }
    }

    fragment FullType on __Type {
      kind
      name
      description
      fields(includeDeprecated: true) {
        name
        description
        args {
          ...InputValue
        }
        type {
          ...TypeRef
        }
        isDeprecated
        deprecationReason
      }
      inputFields {
        ...InputValue
      }
      interfaces {
        ...TypeRef
      }
      enumValues(includeDeprecated: true) {
        name
        description
        isDeprecated
        deprecationReason
      }
      possibleTypes {
        ...TypeRef
      }
    }

    fragment InputValue on __InputValue {
      name
      description
      type { ...TypeRef }
      defaultValue
    }

    fragment TypeRef on __Type {
      kind
      name
      ofType {
        kind
        name
        ofType {
          kind
          name
          ofType {
            kind
            name
            ofType {
              kind
              name
              ofType {
                kind
                name
                ofType {
                  kind
                  name
                  ofType {
                    kind
                    name
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  try {
    // Note: For introspection, we might need to use a different approach
    // Some APIs require a valid JWT even for introspection
    console.log('📡 Fetching schema from B2B GraphQL endpoint...');
    
    // We'll need to exchange a token first for a valid customer
    const customerId = process.env.TEST_B2B_CUSTOMER_ID;
    const customerToken = process.env.TEST_B2B_CUSTOMER_TOKEN;
    
    if (!customerId || !customerToken) {
      console.error('❌ Missing TEST_B2B_CUSTOMER_ID or TEST_B2B_CUSTOMER_TOKEN for schema introspection');
      process.exit(1);
    }

    // Exchange token
    const tokenResponse = await fetch('https://api-b2b.bigcommerce.com/api/io/auth/customers/storefront', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'authToken': b2bApiToken,
      },
      body: JSON.stringify({
        channelId,
        customerId,
        customerAccessToken: {
          value: customerToken,
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
      }),
    });

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed: ${tokenResponse.status}`);
    }

    const tokenData = await tokenResponse.json();
    const jwtToken = Array.isArray(tokenData.data.token) 
      ? tokenData.data.token[0] 
      : tokenData.data.token;

    console.log('✅ Got JWT token for introspection');

    // Now fetch the schema
    const response = await fetch('https://api-b2b.bigcommerce.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${jwtToken}`,
        'X-Store-Hash': storeHash,
        'X-Channel-Id': channelId,
      },
      body: JSON.stringify({
        query: introspectionQuery,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch schema: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (result.errors) {
      console.error('GraphQL Errors:', result.errors);
      throw new Error('Failed to introspect schema');
    }

    // Write the introspection result
    const outputPath = path.join(__dirname, '..', 'src', 'b2b-graphql-env.d.ts');
    
    const schemaTypes = `/* eslint-disable */
/* This file is auto-generated. Do not edit manually. */

export type introspection = ${JSON.stringify(result.data, null, 2)};
`;

    fs.writeFileSync(outputPath, schemaTypes);
    console.log(`✅ Schema types written to ${outputPath}`);

  } catch (error) {
    console.error('❌ Failed to fetch schema:', error);
    process.exit(1);
  }
}

fetchB2BSchema().catch(console.error);