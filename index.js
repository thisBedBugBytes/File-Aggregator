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
      secret: process.env.SESSION_SECRET,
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

// Legacy token refresh and storage routes are no longer used.

app.listen(5000, () => {
    console.log("App is listening on port 5000")
});

