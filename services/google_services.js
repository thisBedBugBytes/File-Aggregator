const {google} = require('googleapis');
const StorageService = require('./StorageService.js');
const { refreshAccessToken } = require('../controllers/Auth_Service.js');
const { db } = require('../scripts/firebase_admin.js');
const streamifier = require('streamifier');
require('dotenv').config(); 


const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI } = process.env;

class GoogleServices extends StorageService{
    constructor(tokens){
        super('google');
        console.log(`Provider in GoogleServices constructor: ${this.provider}`);
        this.oauthClient = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI );
        this.expires_in = Date();
     if(tokens){
        this.access_token = tokens.access_token;
        this.refresh_token = tokens.refresh_token;
    }
    else{
        this.access_token = null;
        this.refresh_token = null;
    }
        this.drive = null;
        
    }

    getClassName(){
        return this.constructor.name;
    }

    async getAuthUrl(email){
        this.oauthClient.setCredentials({
            access_token: this.access_token,
            refresh_token: this.refresh_token
        });
        
        const state = email + this.provider;
        console.log(`email`)
        const authUrl = await this.oauthClient.generateAuthUrl({
            access_type: 'offline',
            scope: ['https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/userinfo.email'],
            state: state ,
            login_hint: email, 
            prompt: 'consent'
        });
        return authUrl;
    }

    async instantiateDrive(){
        //ensure access token is still valid
       if(!this.access_token){ 
        this.access_token = refreshAccessToken(this.refresh_token, true);
    }
   
    this.oauthClient.setCredentials({
        access_token: this.access_token,
        refresh_token: this.refresh_token,
        scope:["https://www.googleapis.com/auth/drive",'https://www.googleapis.com/auth/userinfo.email']
        
    });
    try{
    this.drive = await google.drive({version: 'v3', auth: this.oauthClient});
    console.log('Drive instantiated.');
    } catch{
        this.access_token = await this.refreshAccessToken();
    try{
        console.log(`inside the try block`);
            
    this.oauthClient.setCredentials({
        access_token: this.access_token,
        refresh_token: this.refresh_token,
        scope:["https://www.googleapis.com/auth/drive",'https://www.googleapis.com/auth/userinfo.email']
        
    });
            this.drive = await google.drive({version: 'v3', auth: this.oauthClient});
            console.log('Drive instantiated.');
        }catch{
        throw new Error('Method "instantiateDrive" failed to create drive object');
    }
}
    
    }

    async collectTokens (code){
       
        
        const tokens = await new Promise((resolve, reject) => {
            
            this.oauthClient.getToken(code, (err, token) => {
                console.log('getting access token');
                if (err) {
                    reject(err);
                }
                resolve(token);
            });
    });
            this.access_token = tokens.access_token;
            this.refresh_token = tokens.refresh_token;
            const expires_in = tokens.expires_in;
            const tokenData = {refresh_token: this.refresh_token, access_token: this.access_token, expires_in: expires_in};
            console.log(`Tokens: ${tokens}`);
           return tokenData
    }
    async storeTokens(uid, tokens, email,authUrl) {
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
async refreshAccessToken( ) {
    try {
        console.log(`Inside oauth client for ${provider}`);
        
        // Set the refresh token in OAuth client
    
        // this.oauthClient.setCredentials({
        //     refresh_token: this.refresh_token
        // });

        // // Refresh the access token
        // const { credentials } = await this.oauthClient.refreshAccessToken();
        
        // console.log("Refreshed token:", credentials.access_token);
        // this.access_token = (credentials.access_token != null)? credentials.access_token : this.access_token;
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
        if (!response.ok) throw new Error(data.error || "Token refresh failed");
        this.access_token = credentials.access_token;
        this.expires_in = credentials.expires_in;
        
        // Return the new access token
        return credentials.access_token;
    }
   
    catch (error) {
       
        console.error('Error refreshing access token:', error);
     return null;
    }
}
    async getStorage(){
        try{
        console.log(`Inside getStorage for Google`);
        const storage =  await this.drive.about.get({ fields: "storageQuota, user" });
        const availableSpace = storage.data.storageQuota.limit - storage.data.storageQuota.usage;
        return availableSpace;
        } catch(error){
            console.error(`Error fetching storage for ${result.data.user}:`, error);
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
    async uploadChunk(chunk, fileMetadata){
        const fileMedia = {
            body: chunk
        }
        const driveFile = await this.drive.files.create({
            resource: fileMetadata,
            media: fileMedia,
            fields: 'id'
        });
        const driveId = driveFile.data.id;
        console.log(`Chunk ${fileMetadata.index} uploaded successfully to drive ${driveId}`);
        return driveId;

    }

    async getChunk(gDriveFileId){
        const result = await this.drive.files.get({
            fileId: gDriveFileId,
            alt: 'media'
        }, {responseType: 'arraybuffer'});
        console.log(`Chunk size: ${result.data.byteLength} bytes`);
        return result.data;
    }
    async deleteChunk(gDriveFileId){
        this.drive.files.delete({fileId:gDriveFileId}, (err)=>{
            if (err) {
                console.error('Error deleting chunk:', err);
                return;
            }
        });
            console.log("chunk deleted");
 
        }
}
module.exports =  GoogleServices;