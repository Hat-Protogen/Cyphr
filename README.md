Running this project MAY require access to the database through a firebase login, so it's recommended to go to where it is hosted
(Cyphr-b53ab.web.app)

However, if you can run it in the terminal with the firebase login & dependencies, it can be ran with:
```
npm run dev
```

It may require the creation/use of another firebase project, which can be done with:
```
firebase login
firebase init
```

It also requires a firebase.ts file at src>lib>firebase.ts
```
  // Import the functions you need from the SDKs you need
  import { initializeApp } from "firebase/app";
  import { getAuth, GoogleAuthProvider } from "firebase/auth";
  import { getFirestore } from "firebase/firestore";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries
  
  // Your web app's Firebase configuration
  // Configs from your firebase app
  const firebaseConfig = {
      apiKey: "",
      authDomain: "",
      projectId: "",
      storageBucket: "",
      messagingSenderId: "",
      appId: ""
  };
  
  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  export const auth = getAuth(app);
  export const db = getFirestore(app);
  export const googleProvider = new GoogleAuthProvider();
```

# The main page is stored in src>routes>+page.svelte

General dependencies are:
npm,
firebase sdk,
(and that should be it)
