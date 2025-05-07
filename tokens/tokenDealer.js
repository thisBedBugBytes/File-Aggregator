const { db, admin } = require('../scripts/firebase_admin.js'); 
const { GoogleTokenManager } = require('../tokens/googleTokenmanager.js');
const { DropboxTokenManager } =  require('../tokens/dropboxTokenManager.js');
const { TokenManager} =  require('../tokens/tokenManager.js');
const TokenFactory = require('../tokens/TokenFactory.js');

TokenFactory.register('google', GoogleTokenManager);
TokenFactory.register('dropbox', DropboxTokenManager);

class TokenDealer {
    constructor(uid) {
      this.uid = uid;
      this.tokenList = new Map(); // Using Map for credentials -> token mapping
    }
  
    /**
     * Store tokens in Firebase
     * @param {string} uid - User ID
     * @param {Object} tokens - Access and refresh tokens
     * @param {string} email - Email identifier
     * @param {string|URL} authUrl - Authorization URL
     * @returns {Promise<string>} Success message
     */
    async storeTokens(tokens, email, provider, authUrl) {
      const docId = email + provider; // Using email+provider as the unique identifier
      const userTokens = db.collection('UserTokens').doc(this.uid).collection('emails').doc(docId);
      
      const authUrlString = typeof authUrl === 'string' ? authUrl : authUrl.toString();
      
      // Convert expiry date to Firebase Timestamp
      let expiryTimestamp;
      if (tokens.expires_in instanceof Date) {
        expiryTimestamp = admin.firestore.Timestamp.fromDate(tokens.expires_in);
      } else if (typeof tokens.expires_in === 'number') {
        // Assume it's milliseconds since epoch
        expiryTimestamp = admin.firestore.Timestamp.fromMillis(tokens.expires_in);
      } else {
        // Default to 1 hour from now if no valid expiry
        expiryTimestamp = admin.firestore.Timestamp.fromDate(
          new Date(Date.now() + 3600 * 1000)
        );
      }
  
      await userTokens.set({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        provider: provider,
        authorized: true,
        authUrl: authUrlString,
        expires_in: expiryTimestamp,
        creds: email
      }, { merge: true });
      
      return 'Success';
    }
  
    /**
     * Load and validate all tokens for a user
     * @returns {Promise<Map>} Map of credential keys to valid access tokens
     */
    async loadValidTokens() {
      try {
        // Clear existing token list
        this.tokenList.clear();
        
        // Load tokens from Firebase
        const userTokens = await this.loadTokensFromDB();
        
        // Process each token
        for (const tokenData of userTokens) {
          await this.processToken(tokenData);
        }
        
        return this.tokenList;
      } catch (error) {
        console.error('Error loading valid tokens:', error);
        throw error;
      }
    }
  
    /**
     * Load raw token data from Firebase
     * @returns {Promise<Array>} Array of token documents
     */
    async loadTokensFromDB() {
      const userTokens = db.collection('UserTokens').doc(this.uid).collection('emails');
      const snapshot = await userTokens.get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    }
  
    /**
     * Process a single token - validate and refresh if needed
     * @param {Object} tokenData - Token data from Firebase
     */
    async processToken(tokenData) {
      try {
        const { provider, access_token, refresh_token, expires_in, creds, id } = tokenData;
        
        // Convert Firebase Timestamp to JS Date for comparison
        let expiryDate;
        if (expires_in && expires_in.toDate) {
          // It's a Firebase Timestamp
          expiryDate = expires_in.toDate();
        } else if (typeof expires_in === 'number') {
          // It's milliseconds since epoch
          expiryDate = new Date(expires_in);
        } else {
          // Default to expired so we'll refresh
          expiryDate = new Date(0);
        }
  
        // Check if token is expired or will expire soon (5 minutes buffer)
        const isExpired = Date.now() >= expiryDate.getTime() - (5 * 60 * 1000);
        
        if (isExpired) {
          await this.refreshAndStoreToken(provider, access_token, refresh_token, creds, id);
        } else {
          // Token is still valid, add to token list
          const credKey = creds + provider;
          this.tokenList.set(credKey, access_token);
        }
      } catch (error) {
        console.error(`Error processing token: ${error.message}`);
        // Continue with other tokens even if one fails
      }
    }
  
    /**
     * Refresh a token and store the new version
     * @param {string} provider - Service provider
     * @param {string} access_token - Current access token
     * @param {string} refresh_token - Refresh token
     * @param {string} creds - User credentials (email)
     * @param {string} id - Document ID
     */
    async refreshAndStoreToken(provider, access_token, refresh_token, creds, id) {
      try {
        console.log(`Refreshing token for ${provider} with creds ${creds}`);
        
        // Create appropriate token manager for this provider
        const tokenManager = TokenFactory.create(provider, {
          access_token,
          refresh_token
        });
        
        // Refresh the token
        const newTokenData = await tokenManager.refreshTokens();
        
        if (!newTokenData || !newTokenData.access_token) {
          throw new Error(`Failed to refresh token for ${provider}`);
        }
          // Log the raw expires_in value
    console.log(`Raw expires_in value: ${newTokenData.expires_in}, type: ${typeof newTokenData.expires_in}`);
    
        // Convert expires_in (seconds) to milliseconds timestamp
        const expiryDate = new Date(Date.now() + (newTokenData.expires_in * 1000));
        
        // Store the new token in Firebase
        await this.storeTokens(
          {
            access_token: newTokenData.access_token,
            refresh_token: refresh_token, // Usually the refresh token stays the same
            expires_in: expiryDate
          },
          creds,
          provider,
          tokenManager.authUrl || ''
        );
        
        // Add to our token list
        const credKey = creds + provider;
        this.tokenList.set(credKey, newTokenData.access_token);
        
        console.log(`Successfully refreshed token for ${provider}`);
      } catch (error) {
        console.error(`Error refreshing token: ${error.message}`);
        throw error;
      }
    }
  
    /**
     * Get a specific access token by credentials and provider
     * @param {string} creds - User credentials (email)
     * @param {string} provider - Service provider
     * @returns {string|null} Access token or null if not found
     */
    getAccessToken(creds, provider) {
      const credKey = creds + provider;
      return this.tokenList.get(credKey) || null;
    }
  
    /**
     * Revoke a specific token
     * @param {string} creds - User credentials (email)
     * @param {string} provider - Service provider
     */
    async revokeToken(creds, provider) {
      try {
        const credKey = creds + provider;
        
        // Get current token data
        const userTokens = db.collection('UserTokens').doc(this.uid).collection('emails').doc(credKey);
        const doc = await userTokens.get();
        
        if (!doc.exists) {
          throw new Error('Token not found');
        }
        
        const tokenData = doc.data();
        
        // Create token manager to revoke
        const tokenManager = TokenFactory.create(provider, {
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token
        });
        
        // Revoke the token
        await tokenManager.revokeTokens();
        
        // Update database
        await userTokens.update({
          authorized: false
        });
        
        // Remove from token list
        this.tokenList.delete(credKey);
        
        return true;
      } catch (error) {
        console.error(`Error revoking token: ${error.message}`);
        throw error;
      }
    }
  }
  
  module.exports = { TokenDealer };