export function buildAuthHeaders(b2bApiToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'authToken': b2bApiToken, // Note: NOT Authorization Bearer
  };
}

export function buildGraphQLHeaders(
  jwtToken: string,
  storeHash: string,
  channelId: string,
): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${jwtToken}`,
    'X-Store-Hash': storeHash,
    'X-Channel-Id': channelId,
  };
}