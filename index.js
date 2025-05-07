let express = require('express');
const multer = require('multer');
const formidable = require('formidable');
const fs = require('fs');
const {google, resourcesettings_v1} = require('googleapis');
const session = require('express-session');
const dotenv = require('dotenv');
const admin = require('firebase-admin');
const cors = require("cors");
const { storeUserUid, getABuckerProvider }  = require('./scripts/metadata.js');

const GoogleServices = require('./services/google_services.js');
const DropboxServices = require('./services/dropbox.js');
const ServiceFactory = require('./services/storage_service_control.js');
const axios = require('axios');

const router = require('./routes/endpoints.js'); // Adjust path if needed

// Download from Firebase console
ServiceFactory.register('google', GoogleServices);
ServiceFactory.register('dropbox', DropboxServices);


dotenv.config();



const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = "http://localhost:5000/accounts/oauth2callback";


let app = express();


app.use(
    session({
      secret: "secretkey",
      resave: false,
      saveUninitialized: true, // Set to false to avoid saving empty sessions
      cookie: {
        secure: false, // Set to true in production (HTTPS)
        httpOnly: true, // Prevent client-side JS from accessing the cookie
        sameSite: "lax", // Helps with CSRF protection
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      },
    })
  );


  app.use(
    cors({
      origin: "http://localhost:5000", // Replace with your frontend URL
      credentials: true, // Allow cookies to be sent
      methods: 'GET,POST',
      allowedHeaders: 'Authorization,Content-Type'
    })
  );



const db = admin.firestore();
const auth = admin.auth();
let user = null;


async function  authenticateUsers(req, res, next) {
    const authHeader = req.headers.authorization;
    console.log("Request Headers:",authHeader.split('Bearer ')[1]);

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: "Unauthorized user! No Bearer token provided." });
    }

    // Extract the token
    const idToken = authHeader.split('Bearer ')[1];
    if (!idToken) return res.status(401).json({ error: 'Token missing!' });
    
     
    if(!idToken){
        return res.status(401).json({error: "Unauthorized user!"});
        console.log("Didnt get the uid");
    }
    try{
     //   console.log(`IdToken: ${idToken}`);
        const dcToken = await auth.verifyIdToken(idToken, true);
       // console.log(`got the IdToken: ${dcToken}`);
        req.session.uid = dcToken.uid;
        req.session.save();
       const uid = req.session.uid;
        console.log("Im here for the uid");
        console.log(req.session.uid);
        next();
    }catch{
        return res.status(403).json({error: "Invalid Token!"});
    }
}

//authentication and meta data

app.get('/get_uid', authenticateUsers, async (req, res)=>{

   const uid = req.session.uid;

    if(uid){

        console.log(req.session.uid);
        const tokenRf = await db.collection('UserTokens').doc(uid);
        tokenRf.set({
        createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

    }else{
        res.send('Uid is null');
        console.log('Uid is null');
    }
});


const upload = multer({ storage: multer.memoryStorage() });

app.use(express.urlencoded({extended: false}));
app.use(express.json());
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Credentials', true);
    next();
});

app.set('view engine', 'ejs');
app.use("/scripts",express.static('scripts'));

// Middleware to use the router



app.use('/api', router);

app.get('/accounts/oauth2callback', async (req, res) => {
    try{
        console.log(`inside oauthcallback`);
        const code = req.query.code;
        console.log(`code:${code}`);
        const uid = req.session.uid;
        console.log(`uid:${req.session.uid}`);
        const email = req.query.state;
        const {id, provider, authUrl } = await getABuckerProvider(uid, email);
    
      
       const service = ServiceFactory.create(provider, null);
       const tokens = await service.collectTokens(code);
       
    
       await service.storeTokens(uid,tokens, email, authUrl);
       await service.instantiateDrive();
       console.log(`token collected and stored for ${email}`);
       res.redirect('/api/add_email', );
    
       }catch(error){
        console.log(`error: ${error}`);
        res.status(500).send("An error occured");
       }
});

// oauth2Client.on('tokens', (tokens) => {
//     if (tokens.refresh_token) {
//       // store the refresh_token in your secure persistent database
//       console.log(tokens.refresh_token);
//     }
//     console.log(tokens.access_token);
//   });

//   const refreshAccessToken = async function(refresh_token, authorized) {
//     try {
//         console.log(`Inside oauth client for ${authorized}`);
        
//         // Set the refresh token in OAuth client
//         if(authorized){
//         oauth2Client.setCredentials({
//             refresh_token: refresh_token
//         });

//         // Refresh the access token
//         const { credentials } = await oauth2Client.refreshAccessToken();
        
//         console.log("Refreshed token:", credentials.access_token);

//         // Return the new access token
//         return credentials.access_token;
//     }
//     else{
//          console.log("this email hasnt been authorized yet");
//         return null;
//     }
//     } catch (error) {
       
//         console.error('Error refreshing access token:', error);
//      return null;
//     }
// };
// const getDriveAndStorage = async function (uid) {
//     console.log(`uid: ${uid}`);
//     const result = {};  // Object to store { email: { drive, storage } }
    
//     const emailsRef = db.collection('UserTokens').doc(uid).collection('emails');
//     const docs = await emailsRef.get();  // Fetch all emails

//     for (let doc of docs.docs) {  
//         const data = doc.data();
//         const email = doc.id;
//         const refresh_token = data.refresh_token;
//         const authUrl = data.authUrl;
//         const authorized = data.authorized;
//         const access_token = await refreshAccessToken(refresh_token, authorized);

//         if (!access_token) {
//             return authUrl;  // Redirect user to reauthorize
//         }

//         oauth2Client.setCredentials({
//             access_token: access_token,
//             refresh_token: refresh_token,
//             scope: "https://www.googleapis.com/auth/drive"
//         });

//         const drive = google.drive({ version: "v3", auth: oauth2Client });

//         try {
//             const storageData = await drive.about.get({ fields: "storageQuota" });
//             const availableSpace = storageData.data.storageQuota.limit - storageData.data.storageQuota.usage;
//             result[email] = { drive, storage: availableSpace };  // Store both drive and storage
//         } catch (error) {
//             console.error(`Error fetching storage for ${email}:`, error);
//             result[email] = { drive, storage: null };  // Store drive, but no storage data
//         }
//     }

//     return result;  
// };


// //add emails page


// app.get('/add_email', async (req, res) => {
//     const uid = req.session.uid;
//     // Initialize emails in session if not already done
//     if (!uid) {
//      return res.status(401).json({error:"No uid"});
//     }
//      console.log("in add email");
//     const s = await getDriveAndStorage(req.session.uid);
//   if(s){
//     console.log(s);
//   }
//      console.log(uid);
//      console.log("end add email");
//     const tokenEmail = db.collection('UserTokens').doc(uid);
//     const emailCol = tokenEmail.collection('emails');
//     // If you want to add new emails from the query string or other input
//     const newEmails = req.query.emails ? req.query.emails.split(',') : [];

//     // Concatenate new emails to the session list
//     //req.session.emails = req.session.emails.concat(newEmails);

//     // Pass the emails to the EJS template
//     if(newEmails.length===0){
//        // console.log(req.session.uid);
//         res.render('add_email', {uid:uid});
//     }
// });



// app.post('/update_emails', (req,res)=>{
//     // console.log('Request Headers:', req.headers);  
//     // console.log('Session UID:', req.session.uid); // Debugging
//     // console.log('Session:', req.session); // Debugging
  
//     const email = req.body.email;
//     const uid = req.session.uid;
//     console.log(uid);
//     console.log(email);
//     const userToken = db.collection('UserTokens').doc(uid).collection('emails').doc(email);
//     userToken.set({
//         authorized: false,
//         access_token: null,
//         refresh_token: null
//     }).then(()=>res.status(200).json({message: 'Email added successfully'}));
// });

// //get the emails for frontend
// app.get('/get_emails', (req,res)=>{
//     //const store = getStorage(req.session.uid);
//     const uid = req.session.uid;
//     if(!uid){
//         return res.status(400).json({error:"User has not been authenticated"});
//     }
//     const tkRef = db.collection('UserTokens').doc(uid).collection('emails');

//     tkRef.get()   //returns a snapshot of the db collection
//     .then(snaps =>{
//         let emails = [];
//         snaps.forEach(doc =>{
//             const eData = doc.data();
//           if(!eData.authorized) { emails.push(doc.id);}
//         });
//         res.json({emails});
//     }).catch(error=>{
//         console.log(error);
//         return res.status(500).json({error:"No emails found"});
   

//     });
// });

// app.get('/submit_emails', (req,res)=>{
//     emails = req.query.emails? req.query.emails.split(',') : [];
//     let authUrls = []; // Ensure this is initialized here
//     uid = req.session.uid;
//     emails.forEach(email => {
    
//         const authUrl = oauth2Client.generateAuthUrl({
//             access_type: 'offline',
//             scope: ['https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/userinfo.email'],
//             state: email ,// Attach the email as state to associate with the tokens,
//             login_hint: email, 
//             prompt: 'consent'
//         });
//         if(uid){
//             const tkRef = db.collection('UserTokens').doc(uid).collection('emails').doc(email);
//             tkRef.set({
//                 authUrl: authUrl
//             });
            
//         }
//         else{
//             console.log("no uid");
//         }
//         console.log(authUrl);
//         console.log(req.session.uid);
//         authUrls.push({ email, authUrl });
        
     
//     });
//     console.log('Generated authUrls:', authUrls);

//     res.json(authUrls);

//     // Pass authUrls to the view after processing the emails
   
// });


// //files
// app.get('/dashboard', isAuthenticated, (req,res)=>{

    
//     const drive = google.drive({version: 'v3', auth:oauth2Client});

//     drive.files.list({
//         pageSize:20,
//         fields: "files(id,name,mimeType)" //the attributes we want to see
//     },(err, response) => {
//         console.log(response.data.files);
//         res.render('dashboard', {files:response.data.files});
//     })
// });

// //chunk files

//  const CHUNK_SIZE = 16 * 1024 * 1024; //16MB

// const makeChunks = async function (fileSize, uid){
//     const accounts = await getDriveAndStorage(uid);

//     const sortedAccounts = Object.entries(accounts)
//     .sort((a,b)=>b[1].storage - a[1].storage);
   
//     const totalStorage = sortedAccounts.reduce((sum, [_, account]) => sum+account.storage, 0);
   

//     const chunks = [];
//     if(CHUNK_SIZE >= totalStorage){
//         console.warn("Need to add more drive space");
//         return chunks;
//     }

//     let remainingSize = fileSize;
//     let index = 0;
   
    
//     for( let [email, {drive, storage}] of sortedAccounts){
//         if(remainingSize <=0) break;
//         let chunkSize = Math.min(CHUNK_SIZE, storage);
//         chunkSize = Math.min(remainingSize, chunkSize);
//      if(chunkSize > 0){
//         chunks.push({email, drive, chunkSize, index});
//         index++;
//         remainingSize -= chunkSize;
//         storage = Math.max(0, storage - chunkSize);
//        // sortedAccounts.storage -= chunkSize;
//      }
//     }
//     if(remainingSize > 0){
//         console.warn("Not files have been chunked due to limited space");
//     }
//   return chunks;


// };

// //file io


// app.post('/store2',   (req,res)=>{


    
//        let fileName = "tria;11";
//        let mimeType = '';
//         const form = new formidable.IncomingForm();
        
//         form.parse(req, (err, fields, files) => {
//             console.warn("NOTHING");
//             if (err) {
//                 console.error("Error parsing form:", err);
//                 return res.status(500).send('Error parsing form');
//             }
//             else{
//                 console.log("fields", fields);
//             }
        
//             console.log('Fields:', form);   // File metadata (e.g., name, mimeType)
//             console.log('Files:', files);    
//         // const file = req.body.file;  
//          fileName = fields.fileName[0];
//          mimeType = fields.mimeType[0];  
//         });
    
//         let fileSize = req.headers['content-length'];
//         let buffer = Buffer.alloc(0);
//         console.log(`req.session.uid: ${req.session.uid}`);
    
//         console.log(`Filename: ${fileName}`);
    
//         req.on('data', async (chunk) => {
//             console.log('Received chunk:', chunk.length);
//             buffer = Buffer.concat([buffer, chunk]);
//         });
    
//         req.on('end', async () => {
//             try {
    
//                 // Assume makeChunks() is returning the correct chunk data
//                 const chunks = await makeChunks(fileSize, req.session.uid);
        
//                 // Log UID and chunks to ensure they're correct
//                 console.log("Session UID:", req.session.uid);
//                 console.log("Chunks:", chunks);
        
//                 // Create a unique file ID using Firestore
//                 const fileId = db.collection('UploadedFiles').doc().id;
        
//                 // Loop through the chunks to process and upload them
//                 for (let { email, drive, chunk, index } of chunks) {
//                     try {
//                         const chunkData = buffer.slice(0, chunk); // Get chunk from the buffer
//                         buffer = buffer.slice(chunk); // Remove the processed chunk from the buffer
        
//                         // Prepare the file metadata
//                         const fileMetadata = {
//                             name: `${fileName}_${index}`,
//                             fileId: fileId, 
//                             chunkIndex: index, 
//                             totalChunks: chunks.length,  // Use chunks.length for total number of chunks
//                             chunkSize: chunkData.length,  // Correct this to chunkData.length instead of chunkedData.length
//                             driveId: email, 
//                             uid: req.session.uid
//                         };
        
//                         const fileMedia = {
//                             body:streamifier.createReadStream(chunkData)  
//                         };
        
//                         // Upload the chunk to Google Drive
//                         const driveFile = await drive.files.create({
//                             resource: fileMetadata,
//                             media: fileMedia,
//                             fields: 'id'
//                         });
        
//                         // Log the file upload success for debugging
//                         console.log(`Chunk ${index} uploaded successfully to drive ${drive.id}`);
        
//                         // Store chunk metadata in Firestore
//                         console.log("firestore collection");
//                         const fileRef1 = db.collection('UploadedFiles')
//                         .doc(fileId);
//                         await fileRef1.set({
//                             fileName: fileName.toString()
//                         });
                        
//                         const fileRef = fileRef1.collection('Chunks').doc(index.toString());
//                     console.log("firestore setting");
//                     await fileRef.set({
//                         chunkIndex: index,
//                         totalChunks: chunks.length,
//                         chunkSize: chunkData.length,
//                         fileId: fileId,
//                         chunkLocation: email,
//                         googleDriveFileId: driveFile.data.id,
//                         mimeType: mimeType
//                     }, { merge: true });
                    
//                     const userRef = db.collection('UserTokens')
//                         .doc(req.session.uid)
//                         .collection('Files')
//                         .doc(fileId);
//                     console.log(fileId);
//                     await userRef.set({
//                         totalChunks: chunks.length
//                     }, { merge: true });  // ✅ Correct placement of merge option
//                      // Use merge to avoid overwriting the whole document
                        
//                     } catch (chunkError) {
//                         console.error(`Error uploading chunk ${index}:`, chunkError);
//                         // Optional: You can send an error response or continue with the next chunk
//                     }
//                 }
//         res.redirect('/file_upload');
//             } catch (error) {
//                 console.error("Error in file upload process:", error);
//                 res.status(500).send("Error processing the file upload.");
//             }
            
//         });
        
        
//     });
    

//     const MAX_BUFFER_SIZE = 1024 * 1024 * 2; // 2MB buffer limit

//     let fileBuffer = [];
//     let bufferSize = 0;
    
//     app.post('/store', (req, res) => {
//         const form = new formidable.IncomingForm();
//         let fileName = "your_file_name";  // Can be dynamically set based on form fields
//         let mimeType = '';
//         const fileId = db.collection('UploadedFiles').doc().id;
        
//         form.parse(req, (err, fields, files) => {
//             if (err) {
//                 console.error("Error parsing form:", err);
//                 return res.status(500).send('Error parsing form');
//             }
//             fileName = fields.fileName[0];  // Dynamically set fileName
//             mimeType = fields.mimeType[0];  // Dynamically set mimeType
//         });
    
//         const fileSize = req.headers['content-length'];  // Total size of the file
//         let remainingSize = fileSize;
    
//         req.on('data', (chunk) => {
//             console.log('Received chunk:', chunk.length);
//             fileBuffer.push(Buffer.from(chunk));  // Buffer the chunk
//             bufferSize += chunk.length;  // Update the buffer size
//             remainingSize -= chunk.length;  // Decrease remaining size of the file
    
//             // If buffer exceeds MAX_BUFFER_SIZE, process the buffered chunks
//             if (bufferSize >= MAX_BUFFER_SIZE) {
//                 processFileBuffer(fileBuffer, fileName, mimeType, fileSize, req.session.uid, fileId);
//                 fileBuffer = [];  // Clear the buffer after processing
//                 bufferSize = 0;   // Reset buffer size
//             }
//         });
    
//         req.on('end', () => {
//             if (fileBuffer.length > 0) {
//                 // Process any remaining chunks after upload is complete
//                 processFileBuffer(fileBuffer, fileName, mimeType, fileSize, req.session.uid, fileId);
//             }
//             console.log('File upload completed.');
//             res.send('File uploaded successfully');
//         });
    
//         // Function to process buffered chunks
//         async function processFileBuffer(fileChunks, fileName, mimeType, fileSize, uid, fileid) {
//             let isResponseSent = false; 
//             try {
//                 const chunks = await makeChunks(fileSize, uid);  // Split file into chunks
//                 console.log(chunks)
//                 let buffer =Buffer.from(fileChunks); // Assuming fileChunks is a Buffer
//                 let fileId = fileid; // Assume you have a method to generate a unique fileId
//                 let currentAccountIndex = 0;
//                 // Process each chunk
//                 for (let { email, drive, chunkSize, index } of chunks) {
                    
//                     try {
//                        const chunk = Buffer.from(fileChunks);
//                         const chunkData = buffer.slice(0, chunkSize); // Get chunk from the buffer
//                         buffer = buffer.slice(chunkSize);
//                         console.log(chunkData);

//                         if (!Buffer.isBuffer(chunkData)) {
//                             console.error('Invalid chunk data');
//                             continue;
//                         }

//                         buffer = buffer.slice(chunk); // Remove the processed chunk from the buffer
        
//                         // Prepare the file metadata
//                         const fileMetadata = {
//                             name: `${fileName}_${index}`,
//                             fileId: fileId,
//                             chunkIndex: index,
//                             totalChunks: chunks.length,  // Use chunks.length for total number of chunks
//                             chunkSize: chunkData.length,  // Correct this to chunkData.length instead of chunkedData.length
//                             driveId: email,
//                             uid: uid // Use the UID from session or request
//                         };
        
//                         const fileMedia = {
//                             body: streamifier.createReadStream(chunkData)  // Convert Buffer to stream
//                         };
        
//                         // Upload the chunk to Google Drive
//                         const driveFile = await drive.files.create({
//                             resource: fileMetadata,
//                             media: fileMedia,
//                             fields: 'id'
//                         });
        
//                         // Log the file upload success for debugging
//                         console.log(`Chunk ${index} uploaded successfully to drive ${driveFile.data.id}`);
        
//                         // Store chunk metadata in Firestore
//                         const fileRef1 = db.collection('UploadedFiles').doc(fileId);
//                         await fileRef1.set({
//                             fileName: fileName.toString()
//                         }); //maybe i could pass it as param?
        
//                         const fileRef = fileRef1.collection('Chunks').doc(index.toString());
//                         console.log("Firestore setting");
//                         await fileRef.set({
//                             chunkIndex: index,
//                             totalChunks: chunks.length,
//                             chunkSize: chunkData.length,
//                             fileId: fileId,
//                             chunkLocation: email,
//                             googleDriveFileId: driveFile.data.id,
//                             mimeType: mimeType
//                         }, { merge: true });
        
//                         const userRef = db.collection('UserTokens')
//                             .doc(uid)
//                             .collection('Files')
//                             .doc(fileId);
//                         console.log(fileId);
//                         await userRef.set({
//                             totalChunks: chunks.length
//                         }, { merge: true });  
        
//                     } catch (chunkError) {
//                         console.error(`Error uploading chunk ${index}:`, chunkError);
//                         // Optional: You can send an error response or continue with the next chunk
//                         if (err.message.includes('User rate limit exceeded')) {
//                             // If rate limit exceeded, try the next available account
//                             console.log(`Rate limit exceeded for ${email}, switching to next account`);
        
//                             // Increment account index and ensure we don't go out of bounds
//                             currentAccountIndex = (currentAccountIndex + 1) % fileChunks.length;
//                             drive = fileChunks[currentAccountIndex].drive; // Switch to the next drive
//                             continue;  // Retry the current chunk with the next account
//                     }
//                 }
        
//             }
//             if (!isResponseSent && buffer.length === 0) {
//                  isResponseSent = true;
//                 if (!res.headersSent) {
//                     res.redirect('/file_upload');  // Send redirect after processing all chunks
//                 }
//             }
//          } catch (err) {
//                 console.error('Error processing file buffer:', err);
//                 res.status(500).send('File upload failed');
//             }
//         }
        
    
//         // Function to upload a chunk to Google Drive
//         async function uploadChunk(chunkStream, rangeHeader, fileName, mimeType, uid) {
//             try {
//                 // Create an upload session (assuming this part is working)
//                 const uploadSession = await createUploadSession(fileName, mimeType);
//                 const uploadUrl = uploadSession.uploadUrl;
    
//                 // Upload the chunk to Google Drive
//                 await axios.put(uploadUrl, chunkStream, {
//                     headers: {
//                         'Content-Length': chunkStream.length,
//                         'Content-Range': rangeHeader,  // Specify the byte range
//                         'Content-Type': mimeType,      // Ensure the mime type is set correctly
//                     }
//                 });
//                 console.log('Chunk uploaded successfully');
//             } catch (err) {
//                 console.error('Error uploading chunk:', err);
//             }
//         }
    
//         // Mock function to simulate creating upload session
//         async function createUploadSession(fileName, mimeType) {
//             // Assuming an existing upload session creation logic
//             // Return a mock session with an upload URL
//             return { uploadUrl: 'https://mock-upload-url' };
//         }
//     });



// const getChunkData = async function(fileId){
//   const fileRef = db.collection('UploadedFiles').doc(fileId);

//   let fileName = "";
//   await fileRef.get().then(doc =>{
//                                 const data = doc.data();
//                                 fileName = data.fileName
//                               });
//                               console.log(`filename: ${fileName}`);
    
//   const fileDeets = fileRef.collection('Chunks');
//       const snapshot = await  fileDeets.get();
//       let chunks = [];
        
//      const chunkPromises = snapshot.docs.map(async (doc)=>{
//         const {chunkIndex, totalChunks, chunkSize,
//                fileId, chunkLocation,googleDriveFileId,
//             mimeType} = doc.data();
//           return  {chunkIndex, totalChunks, chunkSize,
//                 fileId, chunkLocation,googleDriveFileId,
//              mimeType, fileName};

//      });
//      chunks = await Promise.all(chunkPromises);
//             console.log("The chunks:");

//             console.log(chunks);  // This will now show the array of chunk data
      
//        return chunks;
// }



// const extractFirstLine = (rawData) => {
//     // Split the raw data by newline and get the first line
//     const firstLine = rawData.split('\n')[0].trim(); // You can use '\r\n' if it's Windows-style newlines
//     return firstLine;
// };

// const stripMultipartHeaders = (chunkBuffer) => {

    
  

//     const boundary = extractFirstLine(chunkBuffer.toString()); // Replace with your actual boundary
//     const boundaryIndex = chunkBuffer.indexOf(boundary);

//     if (boundaryIndex === -1) {
//         // No boundary found, assume the chunk is raw binary data
//         return chunkBuffer;
//     }

//     // Find the end of the headers
//     const headerEnd = chunkBuffer.indexOf('\r\n\r\n', boundaryIndex);
//     if (headerEnd === -1) {
//         console.error('Header end not found in chunk');
//         return chunkBuffer; // Return the original chunk if headers are not found
//     }

//     // Extract the binary data (skip headers and empty line)
//     const binaryDataStart = headerEnd + 4; // Skip '\r\n\r\n'
//     return chunkBuffer.slice(binaryDataStart);
// };

// app.get('/view/:fileId', async (req, res) => {
//     try {
//         const fileId = req.params.fileId;
//         const chunks = await getChunkData(fileId); // Get chunk metadata from DB
//         if (!chunks || chunks.length === 0) {
//             return res.status(404).send("File not found.");
//         }

//         // Sort chunks in correct order
//         chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);

//         const service = await getDriveAndStorage(req.session.uid); 
//         console.log("Drive service object:", service);

//         const mimeType = chunks[0].mimeType || 'application/octet-stream';
//         console.log(`MIME Type: ${mimeType}`);

//         // Set headers for inline viewing
//         res.setHeader('Content-Type', mimeType);
//         res.setHeader('Content-Disposition', 'inline'); 

//         let mergedBufferArray = []; // Array to hold chunk buffers

//         // Fetch all chunks from Google Drive
//         for (let { chunkIndex, chunkLocation, googleDriveFileId } of chunks) {
//             const drive = service[chunkLocation]?.drive; // Get corresponding Drive object
//             if (!drive) {
//                 console.error("Drive object not found for location:", chunkLocation);
//                 return res.status(400).json({ error: "Invalid drive location" });
//             }
//             console.log("Fetching chunk from:", chunkLocation);

//             try {
//                 // Fetch chunk data as an array buffer
//                 const response = await drive.files.get({
//                     fileId: googleDriveFileId,
//                     alt: 'media',
//                 }, { responseType: 'arraybuffer' });

//                 console.log(`Chunk ${chunkIndex} size: ${response.data.byteLength} bytes`);

//                 // Save individual chunk for debugging
//                 fs.writeFileSync(`chunk_${chunkIndex}.bin`, Buffer.from(response.data));

//                 // Strip multipart headers (if any) and store the cleaned chunk
//                 const cleanedChunkBuffer = stripMultipartHeaders(Buffer.from(response.data));
//                 mergedBufferArray.push(cleanedChunkBuffer);
//             } catch (error) {
//                 console.error('Error fetching file from Google Drive:', error);
//                 return res.status(500).send('Failed to fetch file.');
//             }
//         }

//         // Merge all chunk buffers into a single buffer
//         const mergedBuffer = Buffer.concat(mergedBufferArray);
//         console.log(`Merged buffer size: ${mergedBuffer.length} bytes`);

//         // Save the merged buffer to a file for debugging
//         fs.writeFileSync('debug_merged_file', mergedBuffer);

//         // Verify PNG signature (if the file is a PNG)
//         const pngSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
//         if (mergedBuffer.slice(0, 8).equals(pngSignature)) {
//             console.log('Merged file has a valid PNG signature.');
//         } else {
//             console.error('Merged file does not have a valid PNG signature.');
//         }

//         // Create a readable stream from merged buffer
//         const readableStream = new stream.PassThrough();
//         readableStream.end(mergedBuffer); 

//         // Pipe merged file to response
//         readableStream.pipe(res);
        
//     } catch (error) {
//         console.error('Error processing file:', error);
//         res.status(500).send("Internal Server Error");
//     }
// });

// //get files from database
// const getUploadedFiles = function (){};

// app.get('/file_upload', (req, res)=>{
// console.log(req.session.uid);
//     res.render('file_upload');
// });




// //file io
// app.get('/download/:fileId', async (req,res)=>{
//     try {
//         const fileId = req.params.fileId;
//         const chunks = await getChunkData(fileId); // Get chunk metadata from DB
//         const fileName = chunks[0].fileName || `Default_${fileId}`;
//         if (!chunks || chunks.length === 0) {
//             return res.status(404).send("File not found.");
//         }

//         // Sort chunks in correct order
//         chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);

//         const service = await getDriveAndStorage(req.session.uid); 
//         console.log("Drive service object:", service);

//         const mimeType = chunks[0].mimeType || 'application/octet-stream';
//         console.log(`MIME Type: ${mimeType}`);

//         const extension = getFileExtensionFromMimeType(mimeType);
        
//         res.setHeader('Content-Type', mimeType);
//         res.setHeader('Content-Disposition', `attachment; filename=${fileName}.${extension}`); 

//         let mergedBufferArray = []; // Array to hold chunk buffers

//         // Fetch all chunks from Google Drive
//         for (let { chunkIndex, chunkLocation, googleDriveFileId } of chunks) {
//             const drive = service[chunkLocation]?.drive; // Get corresponding Drive object
//             if (!drive) {
//                 console.error("Drive object not found for location:", chunkLocation);
//                 return res.status(400).json({ error: "Invalid drive location" });
//             }
//             console.log("Fetching chunk from:", chunkLocation);

//             try {
//                 // Fetch chunk data as an array buffer
//                 const response = await drive.files.get({
//                     fileId: googleDriveFileId,
//                     alt: 'media',
//                 }, { responseType: 'arraybuffer' });

//                 console.log(`Chunk ${chunkIndex} size: ${response.data.byteLength} bytes`);

//                 // Save individual chunk for debugging
//                 fs.writeFileSync(`chunk_${chunkIndex}.bin`, Buffer.from(response.data));

//                 // Strip multipart headers (if any) and store the cleaned chunk
//                 const cleanedChunkBuffer = stripMultipartHeaders(Buffer.from(response.data));
//                 mergedBufferArray.push(cleanedChunkBuffer);
//             } catch (error) {
//                 console.error('Error fetching file from Google Drive:', error);
//                 return res.status(500).send('Failed to fetch file.');
//             }
//         }

//         // Merge all chunk buffers into a single buffer
//         const mergedBuffer = Buffer.concat(mergedBufferArray);
//         console.log(`Merged buffer size: ${mergedBuffer.length} bytes`);

//         // Save the merged buffer to a file for debugging
//         fs.writeFileSync('debug_merged_file', mergedBuffer);

//         // Verify PNG signature (if the file is a PNG)
//         const pngSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
//         if (mergedBuffer.slice(0, 8).equals(pngSignature)) {
//             console.log('Merged file has a valid PNG signature.');
//         } else {
//             console.error('Merged file does not have a valid PNG signature.');
//         }

//         // Create a readable stream from merged buffer
//         const readableStream = new stream.PassThrough();
//         readableStream.end(mergedBuffer); 

//         // Pipe merged file to response
//         readableStream.pipe(res);
        
//     } catch (error) {
//         console.error('Error processing file:', error);
//         res.status(500).send("Internal Server Error");
//     }
// });





// app.post('/upload', isAuthenticated, upload.single('file'), (req,res)=>{
//     const drive = google.drive({version:"v3", auth: oauth2Client});

//     const fileMetadata = {
//         name:req.file.originalname
//     }
//     const fileMedia = {
//         body: fs.createReadStream(req.file.path)
        
//     };
//     drive.files.create({
//         resource:fileMetadata,
//         media: fileMedia,
//         fields: 'id'
//     }, (err, file)=>{
//         notifier.notify({
//             title: 'Job Done!',
//             message: 'YOur file has been uploaded',
//             sound: true,
//             wait: true
//         });
//     });
//     res.redirect('/dashboard');
// });


// app.post('/delete/:fileId', isAuthenticated, (req,res)=>{
//     const fileId = req.params.fileId;

//     const drive = google.drive({version:"v3", auth: oauth2Client});

//     drive.files.delete({fileId:fileId}, (err)=>{
//         if (err) {
//             console.error('Error deleting file:', err);
//             return;
//         }
//         console.log("file deleted");
//         notifier.notify({
//             title: 'Job Done!',
//             message: 'YOur file has been deleted',
//             sound: true,
//             wait: true
//           })
//         res.redirect('/dashboard')
//     });
// });

app.listen(5000, () => {
    console.log("App is listening on port 5000")
});

