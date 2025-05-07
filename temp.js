

// Map MIME types to file extensions
const mimeTypeToExtension = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "application/zip": "zip",
  "application/vnd.ms-excel": "xls",
  "application/msword": "doc",
  // Add other MIME types as needed
};

// Function to get file extension based on MIME type
function getFileExtensionFromMimeType(mimeType) {
  return mimeTypeToExtension[mimeType] || "bin"; // Default to .bin if not found
}



module.exports = [ getFileExtensionFromMimeType ]




// const getDrive = async function (uid){
//   console.log(uid);
//   const drivers = [];
//   const emails = db.collection('UserTokens').doc(uid).collection('emails').get();
//   for (let email of emails.docs) {
//       const data = email.data();
//       const refresh_token = data.refresh_token;
//       const authUrl = data.authUrl;
//       const authorized = data.authorized;
//       const access_token = await refreshAccessToken(refresh_token, authorized);
      
//       if (access_token && refresh_token ) {
//           oauth2Client.setCredentials({
//               access_token: access_token,
//               refresh_token: refresh_token,
//               scope: "https://www.googleapis.com/auth/drive"
//           });
//       }
//       else{
//          return authUrl;
//       }
//       const drive = google.drive({version: 'v3', auth: oauth2Client});
//       drivers.push(drive);
  


//   }
//   return drivers;
// }
// const getStorage = async function(uid) {
//   const storage = [];
//   const emails = db.collection('UserTokens').doc(uid).collection('emails');
//   const docs = await emails.get();  // Get docs using await
//   for (let doc of docs.docs) {  // Use for...of for async handling
//       const data = doc.data();
//       const email = doc.id;
//       const refresh_token = data.refresh_token;
//       const authUrl = data.authUrl;
//       const authorized = data.authorized;
//       const access_token = await refreshAccessToken(refresh_token, authorized);
      
//       if (access_token && refresh_token ) {
//           oauth2Client.setCredentials({
//               access_token: access_token,
//               refresh_token: refresh_token,
//               scope: "https://www.googleapis.com/auth/drive"
//           });
//       }
//       else{
//          return authUrl;
//       }
      
//       console.log("inside the storage");
//       const drive = google.drive({ version: "v3", auth: oauth2Client });
//       const storageData = await drive.about.get({ fields: "storageQuota" });  // Use await here too
      
//       const availableSpace = storageData.data.storageQuota.limit - storageData.data.storageQuota.usage;
      
//       storage.push({ email: email, storage: availableSpace });
//   }
//   return storage;
// };
//    const sortedAccounts = Object.entries(accounts)
// .sort((a,b)=>b[1].storage - a[1].storage);
// const totalStorage = sortedAccounts.reduce((sum, [_, account]) => sum+account.storage, 0);
// if(totalStorage < fileSize){}
// 
// const refreshAccessToken = async function(refresh_token){
//   try{
//       console.log("Inside oauth client");
//       const creds = oauth2Client.credentials;
//       oauth2Client.setCredentials({
//           refresh_token: refresh_token
//       });
      
//       if(!creds.expiry_date || Date.now() >= creds.expiry_date){
//           console.log("Access Token has expired");
//           console.log("Refresh token");
//           console.log(refresh_token);
//         const  {credentials: refreshedCreds} = oauth2Client.refreshAccessToken();
//         oauth2Client.setCredentials(refreshedCreds);
          
      
//       console.log('Access token refreshed:', refreshedCreds);
//       return refreshedCreds.access_token;
//       }
//   } catch (error) {
// //       console.error('Error refreshing access token:', error);
// app.get('/download/:fileId', isAuthenticated, (req,res)=>{
//   const fileId = req.params.fileId;

//   const drive = google.drive({version:"v3", auth:oauth2Client});
//   drive.files.get({
//       fileId:fileId,
//       fields: 'name'
//   }, (err, metaDataResponse)=>{
//       const fileName = metaDataResponse.data.name;
//       drive.files.get({
//           fileId:fileId,
//           alt:'media' },{
//       responseType: 'stream'
//   }, (err, fileResponse)=>{
//       res.setHeader(
//           "Content-Disposition",
//           `attachment; filename="${fileName}"`
//       );
//       fileResponse.data.pipe(res); //downloads the file
//   }); //returns the file
// // });
// // });

// app.post('/store',   (req,res)=>{


    
//    let fileName = "tria;11";
//    let mimeType = '';
//     const form = new formidable.IncomingForm();
    
//     form.parse(req, (err, fields, files) => {
//         console.warn("NOTHING");
//         if (err) {
//             console.error("Error parsing form:", err);
//             return res.status(500).send('Error parsing form');
//         }
//         else{
//             console.log("fields", fields);
//         }
    
//         console.log('Fields:', form);   // File metadata (e.g., name, mimeType)
//         console.log('Files:', files);    
//     // const file = req.body.file;  
//      fileName = fields.fileName[0];
//      mimeType = fields.mimeType[0];  
//     });

//     let fileSize = req.headers['content-length'];
//     let buffer = Buffer.alloc(0);
//     console.log(`req.session.uid: ${req.session.uid}`);

//     console.log(`Filename: ${fileName}`);

//     req.on('data', async (chunk) => {
//         console.log('Received chunk:', chunk.length);
//         buffer = Buffer.concat([buffer, chunk]);
//     });

//     req.on('end', async () => {
//         try {

//             // Assume makeChunks() is returning the correct chunk data
//             const chunks = await makeChunks(fileSize, req.session.uid);
    
//             // Log UID and chunks to ensure they're correct
//             console.log("Session UID:", req.session.uid);
//             console.log("Chunks:", chunks);
    
//             // Create a unique file ID using Firestore
//             const fileId = db.collection('UploadedFiles').doc().id;
    
//             // Loop through the chunks to process and upload them
//             for (let { email, drive, chunk, index } of chunks) {
//                 try {
//                     const chunkData = buffer.slice(0, chunk); // Get chunk from the buffer
//                     buffer = buffer.slice(chunk); // Remove the processed chunk from the buffer
    
//                     // Prepare the file metadata
//                     const fileMetadata = {
//                         name: `${fileName}_${index}`,
//                         fileId: fileId, 
//                         chunkIndex: index, 
//                         totalChunks: chunks.length,  // Use chunks.length for total number of chunks
//                         chunkSize: chunkData.length,  // Correct this to chunkData.length instead of chunkedData.length
//                         driveId: email, 
//                         uid: req.session.uid
//                     };
    
//                     const fileMedia = {
//                         body:streamifier.createReadStream(chunkData)  
//                     };
    
//                     // Upload the chunk to Google Drive
//                     const driveFile = await drive.files.create({
//                         resource: fileMetadata,
//                         media: fileMedia,
//                         fields: 'id'
//                     });
    
//                     // Log the file upload success for debugging
//                     console.log(`Chunk ${index} uploaded successfully to drive ${drive.id}`);
    
//                     // Store chunk metadata in Firestore
//                     console.log("firestore collection");
//                     const fileRef1 = db.collection('UploadedFiles')
//                     .doc(fileId);
//                     await fileRef1.set({
//                         fileName: fileName.toString()
//                     });
                    
//                     const fileRef = fileRef1.collection('Chunks').doc(index.toString());
//                 console.log("firestore setting");
//                 await fileRef.set({
//                     chunkIndex: index,
//                     totalChunks: chunks.length,
//                     chunkSize: chunkData.length,
//                     fileId: fileId,
//                     chunkLocation: email,
//                     googleDriveFileId: driveFile.data.id,
//                     mimeType: mimeType
//                 }, { merge: true });
                
//                 const userRef = db.collection('UserTokens')
//                     .doc(req.session.uid)
//                     .collection('Files')
//                     .doc(fileId);
//                 console.log(fileId);
//                 await userRef.set({
//                     totalChunks: chunks.length
//                 }, { merge: true });  // ✅ Correct placement of merge option
//                  // Use merge to avoid overwriting the whole document
                    
//                 } catch (chunkError) {
//                     console.error(`Error uploading chunk ${index}:`, chunkError);
//                     // Optional: You can send an error response or continue with the next chunk
//                 }
//             }
//     res.redirect('/file_upload');
//         } catch (error) {
//             console.error("Error in file upload process:", error);
//             res.status(500).send("Error processing the file upload.");
//         }
        
//     });
    
    
// });
