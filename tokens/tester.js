// test-token-dealer.js
const { TokenDealer } = require('./tokenDealer.js');

// Replace with a valid user ID from your Firebase
const TEST_USER_ID = 'uLjpeYRWFZgRcTkEu1xhyrKJ8A73';

async function testTokenDealer() {
  try {
    console.log('Starting TokenDealer test...');
    
    // Initialize TokenDealer with the test user ID
    const tokenDealer = new TokenDealer(TEST_USER_ID);
    
    // Test loading and validating tokens
    console.log('Loading tokens...');
    await tokenDealer.loadValidTokens();
    
    // Print the token list to verify
    console.log('Token map size:', tokenDealer.tokenList.size);
    
    // Get specific tokens
    if (tokenDealer.tokenList.size > 0) {
      // Get first token (for testing)
      const firstKey = Array.from(tokenDealer.tokenList.keys())[0];
      console.log('First token key:', firstKey);
      console.log('Access token available:', !!tokenDealer.tokenList.get(firstKey));
      
      // Parse provider from the key (assuming format is email+provider)
      const provider = firstKey.substring(firstKey.lastIndexOf('dropbox') !== -1 ? 'dropbox' : 'google');
      const email = firstKey.replace(provider, '');
      
      // Try to get a specific token
      const specificToken = tokenDealer.getAccessToken(email, provider);
      console.log(`Token for ${email} (${provider}):`, specificToken ? 'Available' : 'Not found');
    } else {
      console.log('No tokens found. Add tokens manually to test further.');
    }
    
    console.log('Test completed successfully!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testTokenDealer();