require('dotenv').config(); 
const {auth} = require('../scripts/firebase_admin.js');
const {google} = require('googleapis');
const {setToken} = require('../scripts/metadata.js');

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;

const oauth2 = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET, 
       "http://localhost:5000/accounts/oauth2callback");
       


const collectGTokens = async function(code, uid, email){
   
    
    const tokens = await new Promise((resolve, reject) => {
        oauth2.getToken(code, (err, token) => {
            if (err) {
                reject(err);
            }
            resolve(token);
        });
});
        const access_token = tokens.access_token;
        const refresh_token = tokens.refresh_token;
        const tokenData = {refresh_token: refresh_token, access_token:access_token};
        console,log(`Tokens: ${tokens}`);
        const result =  await setToken(uid, tokenData, email );
        
        console.log(result);
        return `The tokens were extracted`;
}

const refreshAccessToken = async function(refresh_token, authorized) {
    try {
        console.log(`Inside oauth client for ${authorized}`);
        
        // Set the refresh token in OAuth client
        if(authorized){
        oauth2.setCredentials({
            refresh_token: refresh_token
        });

        // Refresh the access token
        const { credentials } = await oauth2.refreshAccessToken();
        
        console.log("Refreshed token:", credentials.access_token);

        // Return the new access token
        return credentials.access_token;
    }
    else{
         console.log("this email hasnt been authorized yet");
        return null;
    }
    } catch (error) {
       
        console.error('Error refreshing access token:', error);
     return null;
    }
}


const refreshAccessTokens = async function(url, client_id, client_secret, refresh_token){
    try {
        console.log(`Inside refresh tokens`);
        
       
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                client_id: client_id,
                client_secret: client_secret,
                grant_type: "refresh_token",
                refresh_token: refresh_token
              })
        });
        const credentials =  await response.json();
        if (!response.ok) throw new Error(data.error || "Token refresh failed");
        this.access_token = credentials.access_token;
        this.expires_in = credentials.expires_in;
        // Return the new access token
        return credentials;
    }
   
    catch (error) {
       
        console.error('Error refreshing access token:', error);
     return null;
    }
}

const authenticateUsers = async (req, res, next) => {
    try {
        const user = await auth().verifyIdToken(req.headers.authorization);
        req.user = user;
        next();
    } catch (error) {
        res.status(401).send('Unauthorized');
    }
}
module.exports = {collectGTokens, refreshAccessToken, authenticateUsers}