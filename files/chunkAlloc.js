const streamifier = require('streamifier');
const {File} = require('./file.js')
const {StorageManager} = require('../scripts/storageManager.js');
const { storeChunkData, getChunkData, deleteFileData, storeFileMetaData } = require('../scripts/metadata.js');
const { stripMultipartHeaders, extractFirstLine} = require('../controllers/control_centre.js');
const { GoogleTokenManager } = require('../tokens/googleTokenmanager.js');
const { DropboxTokenManager } =  require('../tokens/dropboxTokenManager.js');
const { TokenManager} =  require('../tokens/tokenManager.js');
const TokenFactory = require('../tokens/TokenFactory.js');


// this.fileSize = fileSize;
//             this.mimeType = mimeType;
//             this.extension = extension;
//             this.fileId = fileId;
const CHUNK_SIZE = 2 * 1024 * 1024; //16MB

class Chunk {
    constructor(chunk, identity, fileId, driveId, chunkSize, chunkIndex){
        this.fileId = fileId;
        this.chunkData = chunk;
        this.chunkSize = chunkSize;
        this.chunkIndex = chunkIndex;
        this.identity = identity || '';
        if(driveId){
            this.driveId = driveId;
        }else{
            this.driveId = null;
        }
    }
    setDriveId(driveId){
        this.driveId = driveId;
    }
    setChunkIndex(index){
        this.chunkIndex = index;
    }
}

class ChunkAllocator{
    constructor( uid){
        
        this.storageManager = new StorageManager(uid);
        this.CHUNK_SIZE = 16 * 1024 * 1024; //16MB
    }

    async allocateChunkSpace(fileSize){
        await this.storageManager.loadStorageData();
        const space = await this.storageManager.getStorageDetails();
        console.log(space);
        const sortedSpace =  space.sort((a,b)=>b.storage - a.storage);
        console.log(`sorted: ${sortedSpace}`);

        const chunks = [];

        const freeSpace = await this.storageManager.getAvailableStorage();
        if(this.fileSize > freeSpace){
            console.warn("Need to add more drive space");
            //return chunks;
        }
        let remainingSize = fileSize;
        let index = 0;

        console.log(`inside allocateChunkSpace: ${freeSpace}`);

        for (let i = 0; i < sortedSpace.length && remainingSize > 0; i++) {
            let { service, storage, identity } = sortedSpace[i];
    
            let chunkSize = Math.min(CHUNK_SIZE, storage);
            chunkSize = Math.min(remainingSize, chunkSize);
            console.log(`Storage:${storage} of ${service}`);
            if (chunkSize > 0) {
                chunks.push({ identity, service, chunkSize,  index });
                index++;
    
                remainingSize -= chunkSize;
                sortedSpace[i].storage = Math.max(0, storage - chunkSize); // ✅ Correctly updating storage
            }
        }
        if(remainingSize > 0){
            console.warn("No files have been chunked due to limited space");
        }
      return chunks;
   
    }

    async locateChunkSpace(fileId){
        const chunkMeta = await getChunkData(fileId); //get the chunk data
        
        await this.storageManager.loadStorageData();

        const result = {};

        for(let {chunkIndex, totalChunks, chunkSize,
            fileId, chunkLocation,googleDriveFileId} of chunkMeta){
            const serviceObj = this.storageManager.storageService.find(
                entry => entry.cred === chunkLocation
              ); //get drive service
              try{
              result[chunkLocation] = serviceObj.service;
              }catch(error){
                console.error(`Error inside chunKAlloc: ${chunkLocation}`, error);
              }
            }
        return result;
        
    }

}


// this.chunk = chunk;
// this.fileId = fileId;
// this.driveId = driveId;
// this.chunkSize = chunkSize;
// this.chunkIndex = chunkIndex;

class ChunkManager{
    constructor(fileName, fileid, uid ){
        this.fileName = fileName;
        this.fileId = fileid;
        this.uid = uid;
        this.chunked = [];
        this.chunkAllocator = new ChunkAllocator( uid);
   
    }

    
  async  chunkFile(fileBuffer, fileSize){

        let buffer = fileBuffer; 
        const chunks = await this.chunkAllocator.allocateChunkSpace(fileSize);
       const filesize = fileSize;
        for (let { identity, service, chunkSize, index } of chunks) {
            console.log(`Index: ${index}`);
            const chunkData = buffer.slice(0, chunkSize);
            buffer = buffer.slice(chunkSize);            
            const chunk = new Chunk(
                streamifier.createReadStream(chunkData), // 
                identity, 
                this.fileId,
                null,// No drive assigned yet
                chunkSize,
                index
            );
            
            this.chunked.push({ chunk, service, index });

        }
        console.log(`FileSize inside allocation: ${this.chunked.length}`);
        return this.chunked.length;
    }
   async uploadChunk(){
     console.log(`Inside uploadChunk`);
    // const filesize = this.chunked[0].filesize;
        for (let {chunk, service, index} of this.chunked) {
            console.log(`Inside UploadChunk: ${index}`);
            const fileMetadata = {
                name: `${this.fileName}_${index}`,
                fileId: this.fileId,
                chunkIndex: index,
                totalChunks: this.chunked.length,  // Use chunks.length for total number of chunks
                chunkSize: chunk.chunkSize,  // Correct this to chunkData.length instead of chunkedData.length
                driveId: service.identity,
                uid: this.uid // Use the UI
            };
            
            const driveId = await service.uploadChunk(chunk.chunkData, fileMetadata);
            chunk.setDriveId(driveId);
            chunk.setChunkIndex(index);
            console.log(`Successfully updated chunk${index} to ${service}`);
            await storeChunkData(chunk, index);
         

        }
    
    }
    async mergeChunks(){
        
        const chunks =  await getChunkData(this.fileId);
        if (!chunks || chunks.length === 0) {
            return "File not found.";
        }
        const serviceList = await this.chunkAllocator.locateChunkSpace(this.fileId);
        const buffer = [];
        // Sort chunks in correct order
        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        for(let {chunkIndex, totalChunks, chunkSize,
            fileId, chunkLocation,googleDriveFileId} of chunks){
                const service = serviceList[chunkLocation];
                const data = await service.getChunk(googleDriveFileId);
               const cleanedData = stripMultipartHeaders(Buffer.from(data));
                buffer.push(Buffer.from(cleanedData));
                console.log(`Got chunk_${chunkIndex}`);
  
          }
          const result = Buffer.concat(buffer);
            
            return result;
        }
    async deleteChunks(){
        const chunks = await getChunkData(this.fileId);
        const serviceList = await this.chunkAllocator.locateChunkSpace(this.fileId);
        for(let {chunkIndex, totalChunks, chunkSize,
            fileId, chunkLocation,googleDriveFileId} of chunks){
                const service = serviceList[chunkLocation];
               await service.deleteChunk(googleDriveFileId);
                
                console.log(`deleted chunk_${chunkIndex}`);
  
          }
          await deleteFileData(this.fileId, this.uid);
           console.log(`FIle removed from database`);

    }
    
}

module.exports = {Chunk, ChunkAllocator, ChunkManager};