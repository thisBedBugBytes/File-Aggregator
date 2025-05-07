const express = require('express');
const multer = require('multer');
const formidable = require('formidable');

const StorageManager = require('../scripts/storageManager.js');
const GoogleServices = require('../services/google_services.js');
const DropboxServices = require('../services/dropbox.js');

const {ChunkAllocator, ChunkManager} = require('../files/chunkAlloc.js');
const { File } = require('../files/file.js');
const ServiceFactory = require('../services/storage_service_control.js');
const { getAllBuckets, addBucket, getABuckerProvider,storeFileMetaData,search, storeChunkData, getFileData, getAllFileData }  = require('../scripts/metadata.js');
const { db, auth } = require('../scripts/firebase_admin.js');
const stream = require('stream');
const notifier = require('node-notifier');
const { GoogleTokenManager } = require('../tokens/googleTokenmanager.js');
const { DropboxTokenManager } =  require('../tokens/dropboxTokenManager.js');
const { TokenManager} =  require('../tokens/tokenManager.js');
const TokenFactory = require('../tokens/TokenFactory.js');

require('dotenv').config(); 
const router = express.Router();



ServiceFactory.register('google', GoogleServices);
ServiceFactory.register('dropbox', DropboxServices);
TokenFactory.register('google', GoogleTokenManager);
TokenFactory.register('dropbox', DropboxTokenManager);



router.get('/', async (req,res) => {
    if(req.session.uid){
       // console.log(`Session ID: ${session.id}`);
    const filePromises = await getAllFileData(req.session.uid);
    let files = await Promise.all(filePromises);

    files = files.filter(file => file != null);
    // res.render('index', control_center.display_files );
    if(files.length){
    res.render('index', {files: files, fileSize: files.length});
    }
    else{
        console.log("No files found" + req.session.uid);
        res.render('index', { files: [], fileSize: 0 });
    }
}
    else{
        console.log("No uid found" + req.session.uid);
        res.render('index', { files: [], fileSize: 0 });
    }
});
  
  



const upload = multer({ storage: multer.memoryStorage() });
router.post('/browse', async (req, res)=>{
    res.render('index',  control_center.display_search_result);
});




router.get('/accounts/oauth2callback', async (req, res) => {
   try{
    const code = req.query.code;
    const uid = req.session.uid;
    const email = req.query.state;
    const {result, provider } = await getABuckerProvider(uid, email);

  
   const service = ServiceFactory.create(provider, null);
   const tokens = await service.collectTokens(code);
   const authUrl = service.getAuthUrl(email);

   await service.storeTokens(uid,tokens, email, authUrl);
   await service.instantiateDrive();
   console.log(`token collected and stored for ${email}`);
   res.redirect('/', {uid: uid});

   }catch{
    res.status(500).send("An error occured");
   }
});
router.get('/add_email',  (req, res)=>{

    res.render('add_email');
});

router.post('/update_emails', async (req, res)=>{
    const {email, provider} = req.body; //refers to all credentials ie google account, dropbox etc
    
    const uid = req.session.uid;
    console.log(`updating emails; provider: ${provider}`);

    //get url
    const service = ServiceFactory.create(provider);
    const authUrl = await service.getAuthUrl(email);
    console.log(`service object: ${service} and url: ${authUrl}`);
    const msg = await addBucket(uid, email, authUrl, provider);
    console.log(msg);
     res.status(200).json({message: "Email added successfully"});
     
    
});


router.get('/get_emails', async (req, res) => {
      const uid = req.session.uid;
        // Initialize emails in session if not already done
        if (!uid) {
         return res.status(401).json({error:"No uid"});
        }
         console.log("in get email");
        const buckets = await getAllBuckets(uid);
         console.log(typeof buckets);
         
         console.log("end get email");
        
        if(buckets.length>0) res.json(buckets);
});



//file upload 

router.get('/file_upload', (req, res)=>{
    console.log(req.session.uid);
    res.render('file_upload');
});
const MAX_BUFFER_SIZE = 1024 * 1024 * 2; // 2MB buffer limit

router.post('/store', (req, res, next) => {
    if (!req.session || !req.session.uid) {
        console.log("No UID in session before file upload");
        return res.status(401).send("Unauthorized: No UID in session");
    }
    next();
}, upload.single('File'), async (req, res) => {
    const file = req.file;
    if (!file) {
        return res.status(400).send("No file uploaded");
    }

    const fileName = file.originalname;
    const mimeType = file.mimetype;
    const fileSize = file.size;
    const uid = req.session.uid;

    console.log(`Uid ${uid}`);
    const fileId = db.collection('UploadedFiles').doc().id;
    console.log(`fileId: ${fileId}`);
    console.log(`mimeType: ${mimeType} and extension: ${fileName.split('.').pop()}`);

    // Update UploadedFiles collection
    const fileMetaData = new File(fileSize, fileName, mimeType, fileId);
    console.log(`mimeType: ${file.mimetype} and extension: ${fileName.split('.').pop()}`);

    // Process the file buffer as needed
    const fileBuffer = file.buffer;
    let remainingSize = fileSize;

    

    //upload chunks
    const chunkAlloc = new ChunkManager(fileName, fileId, uid);
    const chunkedData = await chunkAlloc.chunkFile(fileBuffer, fileSize);
    await storeFileMetaData(fileMetaData, chunkedData, uid);

    await chunkAlloc.uploadChunk();

    //res.send('File uploaded successfully');
    res.redirect('/api');
});

//view file
router.get('/view/:fileId', async (req, res) => {
    const fileId = req.params.fileId;
    const fileData = await getFileData(fileId);
    console.log(`Found File Data: ${fileData}`);
    
    const chunkManager = new ChunkManager(fileData.fileName, fileId, req.session.uid);
    
    const result = await chunkManager.mergeChunks();
    if(result === "File not found."){
        
            return res.status(404).send("File not found.");
    }
    console.log(`Merged Buffer size: ${result.length}`);

    const readableStream = new stream.PassThrough();
    readableStream.end(result);

    res.setHeader('Content-Type', fileData.mimeType);
    res.setHeader('Content-Disposition', `inline`);

    readableStream.pipe(res);
    
});


router.get('/download/:fileId', async (req, res) => {
    const fileId = req.params.fileId;

    const fileData = await getFileData(fileId);
    console.log(`Found File Data: ${fileData}`);

    const chunkManager = new ChunkManager(fileData.fileName, fileId, req.session.uid);
    
    const result = await chunkManager.mergeChunks(fileId);
    console.log(`Merged Buffer size: ${result.length}`);

    const readableStream = new stream.PassThrough();
    readableStream.end(result);

    res.setHeader('Content-Type', fileData.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename=${fileData.fileName}`);
    readableStream.pipe(res);
    
});



router.get('/delete/:fileId', async (req, res)=>{
    console.log(`delete file uid: ${req.session.uid}`);
    const fileId = req.params.fileId;
    const fileName = req.query.fileName;
    const chunkManager = new ChunkManager(fileName, fileId, req.session.uid);
    await chunkManager.deleteChunks();
    console.log("file deleted");
    notifier.notify({
        title: 'Job Done!',
        message: 'YOur file has been deleted',
        sound: true,
        wait: true
      });
      res.redirect('/api');

});

router.get('/search?query', async (res, req)=>{
    try {
        const { query } = req.query; // Get search query from frontend

        if (!query) {
            return res.status(400).json({ message: "Search query required" });
        }

        const results = await search(query);
        if (results.length === 0) {
            return res.status(404).json({ message: "No files found" });
        }

        res.json(results);
    }catch (error) {
        console.error("Error searching files:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

module.exports = router;