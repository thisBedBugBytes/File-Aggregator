

class StorageService {

    constructor(provider) {
        if(new.target === StorageService){
            throw new Error('Cannot Instantiate an Abstract Class');
        }
        console.log('StorageService constructor called');
        console.log(`Provider passed: ${provider}`);
        this.provider = provider;
        this.drive = null;
    }  
  

getClassName(){
    throw new Error('Method "className" must be implemented by subclass');
}

async getAuthUrl(){
    throw new Error('Method "getAuthUrl" must be implemented by subclass');
}

async instantiateDrive(tokens){
        throw new Error('Method "createDrive" must be implemented by subclass');
 }

 async collectTokens(code) {
    throw new Error("collectTokens method must be implemented");
}

async storeTokens(uid, tokens, email) {
    throw new Error("storeTokens method must be implemented");
}  
async refreshAccessToken(){
    
    throw new Error("refreshAccessTokens method must be implemented");
}

async uploadChunk(){
    throw new Error('Method "uploadChunk" must be implemented by subclass');
}

async getChunk(){
    throw new Error('Method "getChunk" must be implemented by subclass');
}
async deleteChunk(){
    throw new Error('Method "deleteChunk" must be implemented by subclass');
}
async getStorage(){
    throw new Error('Method "getStorage" must be implemented by subclass');
}
}

module.exports = StorageService;