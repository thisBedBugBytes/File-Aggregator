const { db } = require('../scripts/firebase_admin.js');
const { Dropbox } = require('dropbox');
const axios = require('axios');
const { TokenManager } = require('./tokenManager.js');
require('dotenv').config();


const { DROPBOX_CLIENT_ID, DROPBOX_CLIENT_SECRET, REDIRECT_URI } = process.env;

class DropboxTokenManager extends TokenManager {
  constructor(tokens) {
    super('dropbox');
    this.dropbox = new Dropbox({ clientId: DROPBOX_CLIENT_ID });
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
    try {
      const params = new URLSearchParams();
      params.append('code', code);
      params.append('grant_type', 'authorization_code');
      params.append('client_id', DROPBOX_CLIENT_ID);
      params.append('client_secret', DROPBOX_CLIENT_SECRET);
      params.append('redirect_uri', REDIRECT_URI);

      const response = await fetch('https://api.dropbox.com/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Dropbox token collection failed: ${error.error_description}`);
      }

      const data = await response.json();
      return this._normalizeTokenResponse(data);
    } catch (error) {
      console.error('Dropbox token collection error:', error);
      throw error;
    }
  }

 
async  refreshTokens() {
  try {
    // Configure exactly as in Postman
    const config = {
      method: 'post',
      url: 'https://api.dropbox.com/oauth2/token',
      headers: { 
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.refresh_token,
        client_id: DROPBOX_CLIENT_ID,
        client_secret: DROPBOX_CLIENT_SECRET
      }).toString()
    };
    
    console.log('Making request with config:', {
      ...config,
      data: config.data, // Log the actual data
      headers: config.headers
    });
    
    const response = await axios(config);
    console.log('Response:', response.data);
    return response.data;
  } catch (error) {
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      console.error('Error response:', {
        status: error.response.status,
        data: error.response.data
      });
    } else if (error.request) {
      // The request was made but no response was received
      console.error('No response received:', error.request);
    } else {
      // Something happened in setting up the request that triggered an Error
      console.error('Request setup error:', error.message);
    }
    throw error;
  }
}
  async validateTokens() {
    try {
      const dbx = new Dropbox({ accessToken: this.access_token });
      const response = await dbx.usersGetCurrentAccount();
      return response.status === 200;
    } catch (error) {
      if (error.status === 401) return false;
      throw error;
    }
  }

  async revokeTokens() {
    try {
      const response = await fetch('https://api.dropboxapi.com/2/auth/token/revoke', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.access_token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to revoke Dropbox tokens');
      }
      
      // Clear local tokens
      this.access_token = null;
      this.refresh_token = null;
      this.expiryDate = null;
      
      return true;
    } catch (error) {
      console.error('Dropbox token revocation error:', error);
      throw error;
    }
  }

  _normalizeTokenResponse(data) {
    const tokens = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || this.refresh_token,
      expires_in: Date.now() + (data.expires_in * 1000)
    };

    // Update instance state
    this.access_token = tokens.access_token;
    this.refresh_token = tokens.refresh_token;
    this.expiryDate = tokens.expires_in;

    return tokens;
  }

  async storeTokens(uid, email) {
    await db.collection('UserTokens').doc(uid)
      .collection('dropbox_tokens').doc(email)
      .set({
        access_token: this.access_token,
        refresh_token: this.refresh_token,
        expires_in: this.expiryDate,
        last_updated: new Date()
      }, { merge: true });
  }

  async loadTokens(uid, email) {
    const doc = await db.collection('UserTokens').doc(uid)
      .collection('dropbox_tokens').doc(email).get();

    if (!doc.exists) {
      throw new Error('No Dropbox tokens found');
    }

    const data = doc.data();
    this.access_token = data.access_token;
    this.refresh_token = data.refresh_token;
    this.expiryDate = data.expires_in;

    return data;
  }
  
}

module.exports = { DropboxTokenManager };