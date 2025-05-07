const {google, resourcesettings_v1} = require('googleapis');
const GoogleServices = require('../services/google_services.js');
const DropboxServices =  require('../services/dropbox.js');
const ServiceFactory = require('../services/storage_service_control.js');
const {getAllBuckets} = require('./metadata.js');
const { GoogleTokenManager } = require('../tokens/googleTokenmanager.js');
const { DropboxTokenManager } =  require('../tokens/dropboxTokenManager.js');
const { TokenManager} =  require('../tokens/tokenManager.js');
const TokenFactory = require('../tokens/TokenFactory.js');
TokenFactory.register('google', GoogleTokenManager);
TokenFactory.register('dropbox', DropboxTokenManager);

require('dotenv').config(); 
class StorageManager{

    constructor(uid){
        this.uid = uid;
        this.storageService = [];
    }

 
   addStorage(service, cred){
    this.storageService.push({service, cred});
   }

   //check if the serivce is being created or not
  async loadStorageData(){
    const tokenList = await getAllBuckets(this.uid);
    console.log(tokenList);
    const TokenList = await TokenManager.loadTokens(this.uid);
    TokenList.forEach(async (tokens) => {
        if(tokens.provider === 'dropbox'){
            console.log(`Here for dropbox (1)`);
        }
        let access_token = tokens.access_token;
        const refresh_token = tokens.refresh_token;
        const expires_in = tokens.expires_in;
        const cred = tokens.creds;
        const provider=  tokens.provider;
        const tokenManager = TokenFactory.create(provider, {
            access_token: access_token,
            refresh_token: refresh_token
        });
        console.log(`expriy date: `)
        const isNotValid = TokenManager.isTokenExpired(expires_in);
    if(false){
        // if(tokens.provider === 'dropbox'){
        //     console.log(`Here for dropbox (2) and expires in : ${Date.now() >= expires_in - (300 * 1000)}`);
        // }
        console.log('Insde access token refresh');
        const token = await tokenManager.refreshTokens();
        console.log(`Refrshing done`);
        access_token = token.access_token;
        console.log(`TOkens: ${token.access_token} for ${provider} and before:\n ${access_token} and date: ${token.expires_in}`);
        if (!token) {
            console.error(`Failed to refresh tokens for ${provider}`);
             // Skip this iteration if token refresh failed
          }
        await TokenManager.storeTokens(this.uid,
            {
                access_token: token.access_token,
                refresh_token: refresh_token,
                expires_in: token.expires_in
            },
            cred+provider,
            tokens.authUrl
         );
         if(tokens.provider === 'dropbox'){
            console.log(`Here for dropbox (3)`);
        }
       }
       if(provider === 'dropbox'){
        console.log(`Here for dropbox (4)`);
    }
       
    tokenList.forEach(tokens => {
        const accessToken = tokens.access_token;
        const refreshToken = tokens.refresh_token;
        const cred = tokens.creds;
        const provider=  tokens.provider;
        const service = ServiceFactory.create(provider, { 
            access_token: accessToken, 
            refresh_token: refreshToken
        });
        service.instantiateDrive();
        console.log(`This is the service(inside StorageManager for ${provider}): ${service}`);
        this.addStorage(service, tokens.id);
        });
    });
    return this.storageService;
   }
  async getAvailableStorage(){
    let storage = 0;
    for(const {service, cred} of this.storageService){
        const space = service.getStorage();
        storage += space;
    };
    return storage;
   }
   async getStorageDetails(){
    let storage = [];
   for(const {service, cred} of this.storageService){
        const space = await service.getStorage();
        const  drive = service.drive;
        const identity = cred;
        if(drive){
            storage.push({
                service: service,
                storage: space,
                identity: identity
            });
            console.log(storage);
          
        }else{
            console.log('Drive hasn\'t been instantiated.');
        }
        return storage;

    }
   }
   
}


module.exports= {StorageManager};