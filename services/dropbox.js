const Dropbox = require('dropbox').Dropbox;
const StorageService = require('./StorageService.js');
const { refreshAccessToken } = require('../controllers/Auth_Service.js');
const { db } = require('../scripts/firebase_admin.js');

require('dotenv').config(); 


const { DROPBOX_CLIENT_ID, DROPBOX_CLIENT_SECRET } = process.env;

class DropboxServices extends StorageService{
    constructor(tokens){
        
        super('dropbox', null);
     if(tokens){
        this.access_token = tokens.access_token;
        this.refresh_token = tokens.refresh_token;
    }
    else{
        this.access_token = null;
        this.refresh_token = null;
    }
    this.oauthClient = new Dropbox({
        accessToken: this.access_token,
        clientId: DROPBOX_CLIENT_ID,
        clientSecret: DROPBOX_CLIENT_SECRET,
        fetch: fetch
    })
        this.drive = null;
        this.email = null;
       
    }

    getClassName(){
        return this.constructor.name;
    }

    async getAuthUrl(code){
         const Code = code + this.provider;
        const authUrl = `https://www.dropbox.com/oauth2/authorize?client_id=${DROPBOX_CLIENT_ID}&response_type=code&redirect_uri=http://localhost:5000/accounts/oauth2callback&state=${Code}&token_access_type=offline`;
        this.email = code;
        return authUrl;
    }

    async instantiateDrive(){
        //ensure access token is still valid
        if (!this.access_token) {
            throw new Error('Access token is missing or invalid');
        }
    this.drive = new Dropbox({
    accessToken: this.access_token
    });
    console.log('Dropbox instantiated.');
    try{
        const accountInfo = await this.drive.usersGetCurrentAccount();
        console.log('Dropbox instantiated. User Info:', accountInfo);
  
    } 
  
    catch(error){
        console.log(`Dropbox not instantiated. Error Info for :`, error);
        throw new Error(`Method "instantiateDrive" failed to create drive object ${this.access_token}`);
    }

    
    }

    async collectTokens (code){
      try{
        console.log(`Code: ${code}`);
        const response = await fetch('https://api.dropboxapi.com/oauth2/token', {
            method:'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: new URLSearchParams({
                code: code,
                grant_type: 'authorization_code',
                client_id: DROPBOX_CLIENT_ID,
                client_secret: DROPBOX_CLIENT_SECRET,
                redirect_uri: 'http://localhost:5000/accounts/oauth2callback'
            })
        });
        if(!response.ok) {
            throw new Error(`Error: ${response.status} ${response.statusText}`);
        }
        const data = await response.json();

        this.access_token = data.access_token;
        this.refresh_token = data.refresh_token;

        const expiresIn = data.expires_in; // Dropbox returns expiration in seconds
        const expiresAt = Date.now() + (expiresIn * 1000);

        const tokens = {
            access_token: this.access_token,
            refresh_token: this.refresh_token,
            expires_in: expiresAt
        };
        
        console.log(`Tokens: ${JSON.stringify(tokens)}`);

        return tokens;

      }catch(error){
        console.error('Error getting Dropbox tokens:', error);
        throw new Error('Failed to get Dropbox tokens');
      }
    }
    async storeTokens(uid, tokens, email, authUrl) {
        const docId = email ;
        const userTokens = db.collection('UserTokens').doc(uid).collection('emails').doc(docId);
        const authUrlString = typeof authUrl === 'string' ? authUrl : authUrl.toString();
    await userTokens.set({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_in: tokens.expires_in, 
        authorized: true,
        authUrl: authUrlString
    }, {merge: true});
        return `Success`;
    }
    
    async refreshAccessToken() {
        try {
            if (!this.refresh_token) {
                console.error('No refresh token provided');
                return null;
              }
              
              console.log(`Refreshing token for ${provider}`);
              console.log(`Refresh token (truncated): ${this.refresh_token.substring(0, 20)}...`);
              
            // Create URL-encoded form data
            const params = new URLSearchParams();
            params.append('grant_type', 'refresh_token');
            params.append('refresh_token', this.refresh_token);
            params.append('client_id', DROPBOX_CLIENT_ID);
            params.append('client_secret', DROPBOX_CLIENT_SECRET);
            
            const response = await fetch('https://api.dropboxapi.com/oauth2/token', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
              },
              body: params
            });
            
            // Check if the response is ok
            if (!response.ok) {
              throw new Error(`HTTP error! Status: ${response.status}`);
            }
            
            // Parse the JSON response
            const data = await response.json();
            
            console.log(`Current: ${this.access_token}, New: ${data.access_token}`);
            
            this.access_token = data.access_token || this.access_token;
            this.refresh_token = data.refresh_token || this.refresh_token;
            const expiry_date = Date.now() + (data.expires_in * 1000);
            let uid;
            if(this.email){
                const uidRef = await db.collection('TelegramMappings').doc(email);
                uidRef.get()
                .then(doc=>{
                    const data = doc.data();
                    uid = data.uid;
                }).catch((error)=>{
                    console.error(`There was an error in loading ${this.email}'s dropbox account`, error);
                });
                if(uid){
                    const docId = this.email + provider;
                const userRef = await db.collection('UserTokens').doc(uid).collection('emails').doc(docId);
                userRef.set({
                    access_token: this.access_token,
                    refresh_token: this.refresh_token,
                    expiry_date: expiry_date
                }, {merge: true});
            }
        }
            return {
              access_token: this.access_token,
              refresh_token: this.refresh_token,
              expirys_at: expiry_date
            };
          } catch (error) {
            console.error('Error refreshing access token:', error);
            return null;
          }
    }    
    async getStorage(){
        try {
            const storage = await this.drive.usersGetSpaceUsage(); // Changed method name
            console.log(`Inside getStorage for Dropbox`);
            const availableSpace = storage.result.allocation.allocated - storage.result.used;
            return availableSpace;
        } catch(error) {
            console.error(`Error fetching Dropbox storage:`, error); // Removed undefined storage reference
            throw error; // Always re-throw to handle upstream
        }
    }


// name: `${fileName}_${index}`,
// fileId: fileId,
// chunkIndex: index,
// totalChunks: chunks.length,  // Use chunks.length for total number of chunks
// chunkSize: chunkData.length,  // Correct this to chunkData.length instead of chunkedData.length
// driveId: email,
// uid: uid // Use the UID from session or request
//                     };
async uploadChunk(chunk, fileMetadata) {
    try {
        // Dropbox requires a file path (including filename) in metadata
        const response = await this.drive.filesUpload({
            path: `/${fileMetadata.name}_part_${fileMetadata.chunkIndex}`, // Unique path for each chunk
            contents: chunk,
            mode: { '.tag': 'add' }, // Adjust mode as needed
            autorename: true // Set to true if you want automatic conflict resolution
        });

        const fileId = response.result.id; // Dropbox file ID
        console.log(`Chunk ${fileMetadata.index} uploaded to Dropbox. File ID: ${fileId}`);
        return fileId;
    } catch (error) {
        console.error(`Error uploading chunk ${fileMetadata.index}:`, error);
        throw error;
    }
}
    async getChunk(dropBoxFileId){
       try{
        const result = await this.drive.filesDownload({ path: dropBoxFileId });
        console.log("Dropbox download result:", result);
        
        // Check for file binary in either result.result or directly on result
        const buffer = (result.result && result.result.fileBinary) || result.fileBinary;
        if (!buffer) {
            throw new Error('No fileBinary property found in Dropbox response');
        }
        
        // Convert the Node.js Buffer to an ArrayBuffer
        const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
        console.log(`Chunk size: ${arrayBuffer.byteLength} bytes`);
        return arrayBuffer;
       }catch(error){
        console.error('Error downloading Dropbox chunk:', error);
        throw error;
       }
    }
    async deleteChunk(dropBoxFileId){
     await this.drive.filesDeleteV2({path: dropBoxFileId})
     .then(response =>{
        console.log(`File ${dropBoxFileId} deleted successfully: ${response}`);
     })
     .catch(error=>{
        console.log(`Had the following error: ${error}`);
        throw error;
     });
        }
}
module.exports =  DropboxServices;