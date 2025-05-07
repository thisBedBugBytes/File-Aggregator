
  import { auth, db, currentUser } from './firebase_config.js';
  import {createUserWithEmailAndPassword, signOut, signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-auth.js";
  import { doc, setDoc } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js";

  let uid = null;
   //listen for auth state changes
   onAuthStateChanged(auth, user=>{
  
    let signupOption = document.querySelector('#navSignUp');
    let logoutOption = document.querySelector('#navLogOut');
    let loginOption = document.querySelector('#navLogIn');
    let addEmail = document.querySelector('#add_email');
    let fileUpload = document.querySelector('#file_upload');
    console.log(currentUser);
    if(user){
      uid = user.uid;
      logoutOption.style.display = 'block';
      addEmail.style.display = 'block';
      fileUpload.style.display = 'block';
      loginOption.style.display = 'none';
      signupOption.style.display = 'none';
      auth.currentUser.getIdToken(true)
      .then((idToken)=>{
        
        fetch('/get_uid', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${idToken}` 
          }
        }).then(response=> response.json())
        .then(data=>{
          console.log(data);
        })
        .catch(error=> console.log("Error:", error));
      });
    }else{
      logoutOption.style.display = 'none';
      addEmail.style.display = 'none';
      fileUpload.style.display = 'none';
      loginOption.style.display = 'block';
      signupOption.style.display = 'block';
    }

    // fetch('/uid',{
    //   method : 'POST',
    //   headers: {
    //     'Content-Type': 'application/json',
    //     'Authorization': `Bearer ${user.uid}`,  // You can pass UID here if you want
    //   },
    //   body: JSON.stringify({ uid: user.uid }) 
    // }

   // )
    
   });

//send token for uid


   //sign up the user
   const signupForm = document.querySelector('#sign-up');
       signupForm.addEventListener('submit', async(e) =>{
       e.preventDefault();
       //get the number
       const email = signupForm['email'].value;
       console.log(email);
       const password = signupForm['password'].value;
       console.log(password);
       signupForm['email'].value = '';
       signupForm['password'].value = '';

    

      console.log("Attempting user creation...");
       try {
        console.log("Attempting user creation...");
        console.log("Credentials:", { email, password });

        console.log("Attempting user creation...");
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        console.log("User created:", userCredential.user);
        
        const uid = userCredential.user.uid;
        console.log("UID:", uid);
    
        await setDoc(doc(db, "TelegramMappings", email), {
          uid: uid,
          createdAt: new Date()
        });
        console.log("Firestore document created");
        
        window.location.href = "/api";
      } catch (error) {
        console.error("Full error:", error);
      }
       });





    //log user out
      const logout = document.querySelector('#logout');
      logout.addEventListener('click', (e)=>{
        e.preventDefault();
        signOut(auth).then(()=>{
          console.log("User logged out");
       window.location.href="/api";
        });
          
      });



      //log user in
      const loginForm = document.querySelector('#log-in');
      loginForm.addEventListener('submit', (e)=>{
        e.preventDefault();
       
        //get user data
        const email = loginForm['loginEmail'].value.trim();;
        console.log(email);
        const password = loginForm['loginPassword'].value.trim();;
        console.log(password);


        if (!email || !password) {
          console.error("Email and password must be provided");
          return;
      }
  

        signInWithEmailAndPassword(auth, email, password).then(cred=>{
          console.log(cred.user);
          //close the login modal
          const modal =  bootstrap.Modal.getInstance(document.getElementById('loginModal'));
          modal.hide();
          window.location.href="/api";

        });

      });
  