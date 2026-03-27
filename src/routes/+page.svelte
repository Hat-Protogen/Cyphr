<script lang="ts">
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button/index.js";
  import { db } from "$lib/firebase";

  // Firebase authentication(sign in, create new, sign in with google)
  import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
  } from "firebase/auth";
  // Which projects auth to use
  import { auth, googleProvider } from "$lib/firebase";
  // Signs out
  import {
    signOut,
    EmailAuthProvider,
    linkWithCredential,
  } from "firebase/auth";

  import {
    collection,
    getDocs,
    getDoc,
    addDoc,
    deleteDoc,
    doc,
    updateDoc,
  } from "firebase/firestore";

  // Firebase user that's logged in
  import { user } from "$lib/stores/user";
  import { onMount } from "svelte";

  let loginOpen = $state(false);
  let mode: "login" | "register" = $state("login");

  let email = $state("");
  let password = $state("");

  async function handleSubmit() {
    try {
      if (mode === "login") {
      await signInWithEmailAndPassword(auth, email, password);
      getUserData();
    } else {
      await createUserWithEmailAndPassword(auth, email, password);
    }

    loginOpen = false;
    } catch {
      console.log("Invalid credentials");
    }
    
  }

  async function handleGoogleSignIn() {
    await signInWithPopup(auth, googleProvider);
    getUserData();
    loginOpen = false;
  }

  // Logs the user out
  async function handleLogout() {
    await signOut(auth);
  }


  type Chat = {
    allowedUIDs: Array<String>;
    chatName: String;
    docId: String;
  };

  // let collectionToAccess = $state("Group Chats");

  let gcList = $state([]);
  let dmList = $state([]);

  let userDisplayName = $state()

  // Function to read the collection passed as a parameter
  async function readDatabase(collectionName: string, listToSet: Array<Chat>) {
    // Gets the collection from the database
    const databaseCollection = collection(db, collectionName);

    // Gets a "snapshot" or current state of the database
    const snapshot = await getDocs(databaseCollection);

    // Empties out the list to ensure duplicates aren't created
    listToSet = [];

    // Goes through each doc
    for (var doc of snapshot.docs) {
      // Converts the data of the current doc into a Todo object
      var data = doc.data() as Chat;

      // Sets the ID in the type to the documents ID/name
      data.docId = doc.id;

      // Adds the Todo object to the list
      listToSet.push(data);
    }

    // Displays the data of all the docs in the console
    // console.log("Current database data: ");
    // for (let currentTodo of todoList) {
    //   console.log(currentTodo.name + " : " + currentTodo.completed);
    // }
    // for (var i = 0; i < todoList.length; i++) {
    //   todoNameList[i] = todoList[i].name;
    // }
  }

  async function editDocument(
    docId: string,
    field: string,
    newValue: any,
    collectionName: string,
  ) {
    // Updates the document, sets the value in (field) to (newValue)
    try {
      await updateDoc(doc(db, collectionName, docId), field, newValue);

      console.log(
        `Document with ID: ${docId} had the ${field} field set to ${newValue}.`,
      );

      // Updates the current snapshot
      // readDatabase(collectionToAccess);
    } catch (error) {
      // Error is most likely trying to put an incompatible type in a field
      console.log(`Error editing document: `, error);
    }
  }

  async function deleteDocument(
    docId: string,
    collectionName: string,
    listToSet: Array<Chat>,
  ) {
    // Deletes the document with that ID
    await deleteDoc(doc(db, collectionName, docId));

    console.log(
      `Document in collection ${collectionName} with ID: ${docId} deleted.`,
    );
  }

  onMount(async () => {
    if($user !== null){
      await getUserData();
    } 
  });

  async function getUserData(){
    
    if($user !== null){
      let docRef = doc(db, "Accounts", $user.uid);
      let snapshot = await getDoc(docRef);

      let data = snapshot.data();
      userDisplayName = data?.displayName;
    } else {
      console.log("User is null");
    }
  }
  
  
</script>

{#if $user}
  <p>UID: {$user.uid}</p>
  <p>Email: {$user.email}</p>
  <p>Name: {$user.displayName}</p>
  <p>Display name from database: {userDisplayName}</p>
{/if}

<!-- Dialog for logins -->
<Dialog.Root bind:open={loginOpen}>
  <Dialog.Trigger>
    <Button class="btn" variant="outline">Sign In</Button>
    <Button onclick={handleLogout} variant="outline"> Log Out </Button>
  </Dialog.Trigger>

  <Dialog.Content class="sm:max-w-md">
    <Dialog.Header>
      <Dialog.Title>
        {mode === "login" ? "Sign In to Cyphr" : "Create an Account"}
      </Dialog.Title>
    </Dialog.Header>

    <div class="space-y-4">
      <input
        type="email"
        placeholder="Email"
        bind:value={email}
        class="input"
      />

      <input
        type="password"
        placeholder="Password"
        bind:value={password}
        class="input"
      />

      <Button variant="outline" onclick={handleSubmit} class="btn w-full">
        {mode === "login" ? "Sign In" : "Create Account"}
      </Button>

      <Button variant="outline"
        class="text-sm text-muted-foreground underline"
        onclick={() => (mode = mode === "login" ? "register" : "login")}
      >
        {mode === "login"
          ? "Need an account? Create one"
          : "Already have an account? Sign in"}
      </Button>
      <Button variant="outline"
        onclick={handleGoogleSignIn}
        class="border rounded-md py-2 hover:bg-muted transition"
      >
        Continue with Google
      </Button>
    </div>
  </Dialog.Content>
</Dialog.Root>
