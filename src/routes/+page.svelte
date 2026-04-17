<script lang="ts">
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Separator } from "$lib/components/ui/separator/index.js";

  // Firebase authentication(sign in, create new, sign in with google)
  import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    signOut,
    onAuthStateChanged,
    EmailAuthProvider,
    linkWithCredential,
    type User,
  } from "firebase/auth";
  // Which projects auth to use
  import { db, auth, googleProvider } from "$lib/firebase";

  // Doc & Database management
  import {
    collection,
    doc,
    getDocs,
    getDoc,
    addDoc,
    deleteDoc,
    updateDoc,
    onSnapshot,
  } from "firebase/firestore";

  import { onMount } from "svelte";

  import SunIcon from "@lucide/svelte/icons/sun";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import { systemPrefersMode, toggleMode } from "mode-watcher";

  let user: User | null = $state(null);

  onAuthStateChanged(auth, (u) => {
    user = u;
    console.log("User logged in.");
    console.log(user, user?.uid);
    getUserData();
  });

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
    } catch {
      console.log("Invalid credentials");
    }
  }

  // Logs in with google
  async function handleGoogleSignIn() {
    await signInWithPopup(auth, googleProvider);
    getUserData();
  }

  // Logs the user out
  async function handleLogout() {
    await signOut(auth);
  }

  type Chat = {
    allowedUIDs: Array<String>;
    chatName: string;
    docId: any;
    photoURL: string;
  };

  let gcList: Array<Chat> = $state([]);
  let dmList = $state([]);

  onMount(async () => {
    if (user !== null) {
      await getUserData();
    }
  });

  let userDisplayName = $state();
  let username = $state();

  async function getUserData() {
    if (user !== null) {
      let docRef = doc(db, "Accounts", `${user?.uid}`);
      let snapshot = await getDoc(docRef);

      let data = snapshot.data();
      userDisplayName = data?.displayName;
      username = data?.username;
      loadgChats();
    } else {
      console.log("User is null");
    }
  }

  async function loadgChats(){
    let gcCollection = collection(db, "Group Chats");
    let gchatsSnapshot = await getDocs(gcCollection);

    gcList = gchatsSnapshot.docs.map(
      (doc) => ({docId: doc.id, ...doc.data()}) as Chat,);

    // Removes chats that the user isn't in !!!! VERY UNSECURE !!!!
    gcList = gcList.filter(chat => chat.allowedUIDs.indexOf(`${user?.uid}`) >= 0);
  }
  
  let messages = $state([]);

  async function openChat(chatOpened: Chat){
    console.log("opened chat" + chatOpened);
    // Load the messages collection
    let messagesDb = collection(db, "Group Chats", "messages");
    // yadda yadda get the messages doc in the list
  }
 

  async function newChat(){
    await addDoc(collection(db, "Group Chats"), {
      allowedUIDs: [],
      chatName: "",
      photoURL: "",
    });
    console.log("Chat created");
    }
</script>

<!-- LOGGED OUT -->
{#if user === null}
  <div class="flex justify-between">
    <!-- Stuff on the left -->
    <div class="flex w-1/2 justify-center mt-50">
      <h1 class="text-5xl">Welcome to Cyphr!</h1>
    </div>
    <!-- Login on the right -->
    <div class="flex flex-col m-50 items-center">
      <h1 class="text-5xl mb-5">
        {mode === "login" ? "Login" : "Create An Account"}
      </h1>
      <div class="flex flex-col w-110 border rounded-lg p-2 h-100 gap-8">
        <input
          type="email"
          placeholder="Email"
          bind:value={email}
          class="input border-2 w-full rounded-lg h-10"
        />

        <input
          type="password"
          placeholder="Password"
          bind:value={password}
          class="input border-2 w-full rounded-lg h-10"
        />

        <Button variant="outline" onclick={handleSubmit} class="btn w-full h-10">
          {mode === "login" ? "Sign In" : "Create Account"}
        </Button>

        <div class="flex w-full justify-between">
          <Button
            variant="outline"
            class="text-sm text-muted-foreground underline h-10"
            onclick={() => (mode = mode === "login" ? "register" : "login")}
          >
            {mode === "login"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </Button>
          <Button
            variant="outline"
            onclick={handleGoogleSignIn}
            class="border rounded-md py-2 hover:bg-muted transition h-10"
          >
            Continue with Google
          </Button>
        </div>
      </div>
    </div>
  </div>

  <!-- LOGGED IN -->
{:else}
  <!-- WHOLE PAGE DIV -->
  <div class="flex w-full h-dvh justify-between">
    <!-- LEFT SIDEBAR -->
    <div class="h-dvh w-120 border p-4">
      <!-- USER -->
      <div class="flex gap-2 items-center">
        <Avatar.Root>
          <Avatar.Image src={user.photoURL} alt={user.displayName} />
          <Avatar.Fallback>{user.displayName?.substring(0, 1)}</Avatar.Fallback>
        </Avatar.Root>
        <p>{userDisplayName}</p>
        <p class=" text-gray-500">({username})</p>
      </div>
      <p>UID: {user?.uid}</p>
      <p>Email: {user?.email}</p>
      <p>Name: {user?.displayName}</p>
      <p>Display name from database: {userDisplayName}</p>

      <Separator class="mt-5 mb-2"/>
      <p class="text-2xl">GROUP CHATS</p>
      {#each gcList as chat}
       <div>
       <Button class="flex gap-3 items-center outline p-2 h-12 w-full" onclick={() => openChat(chat)}>
        <Avatar.Root>
          <Avatar.Image src={chat.photoURL} alt={chat.chatName} />
          <Avatar.Fallback>{chat.chatName.substring(0, 1)}</Avatar.Fallback>
        </Avatar.Root>
        <p>{chat.chatName}</p>
       </Button>
        
       </div> 
      
      {/each}

      <Separator class="mt-5 mb-2"/>
      <p class="text-2xl">DMS</p>
    </div>
    <!-- CENTER PAGE -->
    <div class="h-full border w-full">
      <!-- Top bar -->
      <div class="flex w-full h-15 border">

      </div>
      <!-- Center content -->
       <div class="flex p-4">

       </div>
    </div>
    <!-- RIGHT SIDEBAR -->
    <div class="h-full min-w-75 border p-4">
    <!-- Top bar -->
    <div class="flex justify-end align-middle gap-2">
      <Button onclick={toggleMode} variant="outline" size="icon">
        <SunIcon
          class="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all! dark:scale-0 dark:-rotate-90"
        />
        <MoonIcon
          class="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all! dark:scale-100 dark:rotate-0"
        />
        <span class="sr-only">Toggle theme</span>
      </Button>
      <Button onclick={handleLogout} variant="outline">Log Out</Button>
    </div>
      
    </div>
  </div>
{/if}
