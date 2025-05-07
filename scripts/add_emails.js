import { auth, db } from './firebase_config.js';
import {createUserWithEmailAndPassword, signOut, signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-auth.js";
   
 
 function addEmail(){
        e.preventDefault(); 
        emailObj = document.querySelector("#add_email");
        email = emailObj['email'].value;

        if(email){
            emails.push(email);

         
            updateEmailList();
            emailObj.value = '';
            
        }else{
            alert("Please enter a valid email!");
        }
    }
    function updateEmailList(email){
        const emailList = document.getElementById("emailList");
        emailList.innerHTML = '';
        emails.forEach((email,index)=>{
            const tr = document.createElement('tr');
            const td = document.createElement('td');

            td.textContent = email;
        
            tr.appendChild(td);
            emailList.appendChild(tr);
        });
    }
    
    function postEmails(){
    const emailQuery = encodeURIComponent(emails.join(','));
    
    fetch(`/submit_emails?emails=${emailQuery}`, {
        method: 'GET'
    }).then(response => response.json())
    .then(authUrls => {
        const tableId = document.getElementById("emailList");
        const tdElements = tableId.getElementsByTagName("td");

        // For each email, match it with the email in the table and add the auth URL
        emails.forEach(email => {
            const authUrl = authUrls.find(url => url.email === email)?.authUrl;
            
            if (authUrl) {
                Array.from(tdElements).forEach((td) => {
                    if (td.textContent === email) {
                        const a = document.createElement('a');
                        a.href = authUrl;
                        a.target = "_blank";
                        a.textContent = email; // Text for the link
                        td.innerHTML = ''; // Clear existing content
                        td.appendChild(a); // Append the link
                    }
                });
                emails.re
            }
        });
    })
    .catch(error => {
        console.error("Error: ", error);
    });
}