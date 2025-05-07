const { refreshToken } = require('firebase-admin/app');
const { db } = require('./firebase_admin.js');
const _ = require("lodash");

//oauth data
const storeUserUid = async function (email, uid) {
    const ref = db.collection('TelegramMappings').doc(email);
    ref.set({
        uid: uid
    })

}


const getAllBuckets = async function(uid){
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


const getABuckerProvider = async function(uid, code){

    const userTokens = db.collection('UserTokens').doc(uid).collection('emails').doc(code);
    
    console.log(uid);
    const snapShot = await userTokens.get();
    if(!snapShot.exists){
        console.error(`No doc entry for ${code}`);
        return null;
    }
    const data = snapShot.data();
    const provider = {
        id: data.id,
        provider: data.provider,
        authUrl: data.authUrl
    }
    console.log(`Proivder: ${provider}`);
    return provider;
   
}

const addBucket = async function (uid, cred, authUrl, provider){
    const docId = cred + provider;
    const userTokens = await db.collection('UserTokens').doc(uid).collection('emails').doc(docId);
    userTokens.set({
        authorized: false,
        access_token: null,
        refresh_token: null,
        authUrl: authUrl,
        provider: provider,
        creds:cred

    }).then(()=> {return 'Email added successfully'});
};


const getTokenForDrive = async function(uid, cred){
    const userTokens = db.collection('UserTokens').doc(uid).collection('emails').doc(cred);
    
    userTokens.get(snapShot=>{
        const data = snapShot.data();
        const access_token = data.access_token;
        const refresh_token = data.refresh_token;
       return {access_token: access_token, refresh_token: refresh_token};
    });
    
}


//search
const search = async function(query){
    const filesRef = db.collection("UploadedFiles");
    let results = [];
    console.log('Inside search');
    // Search by filename
    const filenameSnapshot = await filesRef
        .where("fileName", ">=", query)
        .where("filName", "<=", query + "\uf8ff")
        .get();

    filenameSnapshot.forEach((doc) => results.push({ id: doc.id, ...doc.data() }));

    // Search by ID if query is a valid ID format
    const idSnapshot = await filesRef.doc(query).get();
    if (idSnapshot.exists) {
        results.push({ id: idSnapshot.id, ...idSnapshot.data() });
    }
    return results;
}


//file metadata
const storeFileMetaData = async function(file, chunks, uid){
    //create a refernce in UserTokens
    const ref = await db.collection('UserTokens').doc(uid).collection('Files').doc(file.fileId);
    ref.set({});
   const fileId = await db.collection('UploadedFiles').doc(file.fileId);
   console.log("Updating file metadata");
   fileId.set({
    fileName:file.fileName,
    fileSize: file.fileSize,
    totalChunks: chunks,
    mimeType: file.mimeType,
    extension: file.extension || ""
   });
return;
}
const storeChunkData = async function( chunk, index){
    console.log(`Updating chunk metadata ${chunk.identity}`);
    const uploadedFileRef = await db.collection('UploadedFiles').doc(chunk.fileId);
    const length = _.size(chunk);
   
        const chunkDoc = uploadedFileRef.collection('Chunks').doc(index.toString());
        await chunkDoc.set({
            chunkIndex: index,
            totalChunks: length,
            chunkSize: chunk.chunkSize,
            fileId: chunk.fileId,
            chunkLocation: chunk.identity,
            googleDriveFileId: chunk.driveId
        }, { merge: true });
    console.log(`${chunk.index} metadata stored to file ${chunk.fileId}`);
    
}



const getChunkData = async function(fileId){
    const fileRef = db.collection('UploadedFiles').doc(fileId);
  
    let fileName = "";
    await fileRef.get().then(doc =>{
                                  const data = doc.data();
                                  fileName = data.fileName
                                });
                                console.log(`filename: ${fileName}`);
      
    const fileDeets = fileRef.collection('Chunks');
        const snapshot = await  fileDeets.get();
        let chunks = [];
          
       const chunkPromises = snapshot.docs.map(async (doc)=>{
          const {chunkIndex, totalChunks, chunkSize,
                 fileId, chunkLocation,googleDriveFileId,
             } = doc.data();
            return  {chunkIndex, totalChunks, chunkSize,
                  fileId, chunkLocation,googleDriveFileId};
  
       });
       chunks = await Promise.all(chunkPromises);
              console.log("The chunks:");
  
              console.log(chunks);  // This will now show the array of chunk data
        
         return chunks;
  }

const deleteFileData = async function(fileId, uid){
    const fileRef = await db.collection('UploadedFiles').doc(fileId);

//delete chunks subcollection

const chunkRef = await fileRef.collection('Chunks').get();
chunkRef.forEach((doc)=>{
    doc.ref.delete();
});
//remove all the fields

    await fileRef.delete();

    const userRef = await db.collection('UserTokens').doc(uid).collection('Files').doc(fileId);
    await userRef.delete();

}


  const getAllFileData = async function(uid){

    const fileRef = db.collection('UserTokens').doc(uid).collection('Files');
        const fileId = [];
        
        // First, get the list of file names from the UserTokens collection
        await fileRef.get()
            .then(docs => {
                fileNum = docs.size;
                docs.forEach(doc => {
                    const fileName = doc.id;
                    fileId.push({
                        fileName
                    });
                });
            });
        
        console.log(fileId);
    const filesPromises = fileId.map(async (fileid) => {
        const docId = fileid.fileName;
        console.log(docId);
        const file = db.collection('UploadedFiles').doc(docId);
        try {
            const doc = await file.get();
            const data = doc.data();
            if (data) {
                console.log('File data:', data.fileName);  // Debugging line to check the data structure
                // Ensure fileName exists in the chunk document
                if (data.fileName ) {
                    return {
                        id: doc.id,


                        fileName: data.fileName,
                    };
                }
            }
        } catch (error) {
            console.log("Error getting the files: ", error);
        }
        return null; // Return null if the file does not exist or there's an error
    });
    console.log(`FilePromises: ${filesPromises}`);
    return filesPromises;
  }

  

 const getFileData = async function(fileId){
    const fileRef = db.collection('UploadedFiles').doc(fileId);
  
    let fileName = "Defaulted";
    let mimeType = null;
    let extension = null;
    let fileSize = 0;
    let chunks = -1;

    await fileRef.get().then(doc =>{
                                  const data = doc.data();
                                  fileName = data.fileName;
                                  mimeType = data.mimeType;
                                  extension = data.extension;
                                  fileSize = data.fileSize;
                                  chunks = data.totalChunks;
                                });
                                console.log(`filename: ${fileName}`);
                                return { fileName, fileSize, mimeType, extension, fileSize, chunks};
  }

  

module.exports = {storeUserUid, getAllBuckets, getABuckerProvider,getTokenForDrive, addBucket, storeChunkData, storeFileMetaData, getChunkData, search, getFileData, getAllFileData, deleteFileData}

