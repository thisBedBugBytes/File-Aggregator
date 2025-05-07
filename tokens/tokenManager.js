const { db } = require('../scripts/firebase_admin.js');


class TokenManager {
    constructor(provider) {
      if (new.target === TokenManager) {
        throw new Error('Cannot instantiate abstract TokenManager');
      }
      this.provider = provider;
      this.tokens = null;
    }
  
    // Must be implemented by subclasses
    async collectTokens(code) {
      throw new Error('collectTokens() must be implemented');
    }
  
    async refreshTokens() {
      throw new Error('refreshTokens() must be implemented');
    }
  
    async validateTokens() {
      throw new Error('validateTokens() must be implemented');
    }
  
    async revokeTokens() {
      throw new Error('revokeTokens() must be implemented');
    }
   static async storeTokens(uid, tokens, email,authUrl) {
        const docId = email;
        const userTokens = db.collection('UserTokens').doc(uid).collection('emails').doc(docId);
        const authUrlString = typeof authUrl === 'string' ? authUrl : authUrl.toString();
        console.log(`AuthUrl: ${authUrlString}`)
    await userTokens.set({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        authorized: true,
        authUrl: authUrlString,
        expires_in: tokens.expires_in
    }, {merge: true});
        return `Success`;
    }
   static async loadTokens(uid) {
        const userTokens = db.collection('UserTokens').doc(uid).collection('emails');
           
           console.log(uid);
           const snapShot = await userTokens.get();
           const tokens = snapShot.docs.map(doc => ({
               id: doc.id,
               ...doc.data()
             }));
           console.log(`${tokens}`);
         
           return tokens;
      }
      static isTokenExpired(expiresAt, bufferSeconds = 300) {
        const now = Date.now();
        return now >= (expiresAt - (bufferSeconds * 1000));
      }
    
}

module.exports = { TokenManager }