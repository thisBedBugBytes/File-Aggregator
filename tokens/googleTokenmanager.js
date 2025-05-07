const {google} = require('googleapis');
require('dotenv').config(); 
const { TokenManager } = require('./tokenManager.js');

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI } = process.env;



class GoogleTokenManager extends TokenManager {
    constructor(tokens) {
      super('google');
      this.oauthClient = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        REDIRECT_URI
      );
      if(tokens){
        this.access_token = tokens.access_token;
        this.refresh_token = tokens.refresh_token;
    }
    else{
        this.access_token = null;
        this.refresh_token = null;
    }
    }
  
    async collectTokens(code) {
      const { tokens } = await this.oauthClient.getToken({
        code,
        REDIRECT_URI
      });
      
      this.tokens = {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry_date: tokens.expiry_in
      };
      return this._normalizeTokenResponse(tokens);
    }
  
    async refreshTokens() {
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            grant_type: "refresh_token",
            refresh_token: this.refresh_token
          })
    });
    const credentials =  await response.json();
    if (!response.ok) {
      
      // Example error handling
if (credentials.error === 'invalid_grant') {
  // Remove the invalid token from your storage
  // Flag this account as needing re-authentication
  console.log(`Token for ${this.email} needs re-authentication`);
  // Potentially trigger your re-auth flow here
}
      throw new Error(credentials.error || "Token refresh failed");}
    this.access_token = credentials.access_token;
    this.expires_in = credentials.expires_in;
    // Return the new access token
    
    this.tokens = {
      access_token: credentials.access_token,
      refresh_token: credentials.refresh_token,
      expires_in: credentials.expires_in
    };

    return this.tokens ;
}

catch (error) {
   
    console.error('Error refreshing access token:', error);
 return null;

}
  
    async validateTokens() {
      const ticket = await this.oauthClient.verifyIdToken({
        idToken: this.tokens.access_token,
        audience: process.env.GOOGLE_CLIENT_ID
      });
      return ticket.getPayload();
    }
  
    async revokeTokens() {
      return this.oauthClient.revokeToken(this.tokens.access_token);
    }
    _normalizeTokenResponse(data) {
      const tokens = {
        access_token: data.access_token,
        refresh_token: data.refresh_token || this.refresh_token,
        expires_in: Date.now() + (data.expires_in * 1000)
      };
  
      // Update instance state
      this.access_token = tokens.accessToken;
      this.refresh_token = tokens.refreshToken;
      this.expiryDate = tokens.expires_in;
  
      return tokens;
    }
  }

  module.exports = { GoogleTokenManager }