<script lang="ts">
//#region IMPORTS
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Separator } from "$lib/components/ui/separator/index.js";
  import { Input } from "$lib/components/ui/input/index.js";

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
    Timestamp,
    query,
    orderBy,
    limit,
    startAfter,
    setDoc,
    CollectionReference,
  } from "firebase/firestore";

  import { onMount } from "svelte";

  import SunIcon from "@lucide/svelte/icons/sun";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import { systemPrefersMode, toggleMode } from "mode-watcher";

  import { ScrollState } from "runed";
  //#endregion

  //#region USER LOGIN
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
      if (docRef !== null) {
        let snapshot = await getDoc(docRef);

        let data = snapshot.data();
        userDisplayName = data?.displayName;
        username = data?.username;
        loadgChats();
      } else {
        await setDoc(doc(db, "Accounts", user.uid), {
          displayName: "",
          friendUIDs: [],
          pfpUrl: "",
          username: "",
        });
      }
    } else {
      console.log("User is null");
    }
  }
  //#endregion

  // Little wait function
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  type Chat = {
    allowedUIDs: Array<String>;
    chatName: string;
    docId: any;
    photoURL: string;
    owner: string;
    chatCollection: string;
  };

  type Message = {
    uid: string;
    message: string;
    timeStamp: Timestamp;
    docName: string;
  };

  let formMessage = $state();

  let gcList: Array<Chat> = $state([]);
  let dmList: Array<Chat> = $state([]);


  async function loadgChats() {
    let gcCollection = collection(db, "Group Chats");
    let gchatsSnapshot = await getDocs(gcCollection);

    gcList = gchatsSnapshot.docs.map(
      (doc) =>
        ({
          docId: doc.id,
          chatCollection: "Group Chats",
          ...doc.data(),
        }) as Chat,
    );

    // Removes chats that the user isn't in !!!! VERY INSECURE !!!!
    // REPLACE WITH MAKING IT ONLY READ THE ONES THE USER IS ALLOWED IN
    gcList = gcList.filter(
      (chat) => chat.allowedUIDs.indexOf(`${user?.uid}`) >= 0,
    );
  }

  async function loadDmChats() {
    let dmCollection = collection(db, "DMs");
    let dmchatsSnapshot = await getDocs(dmCollection);

    dmList = dmchatsSnapshot.docs.map(
      (doc) =>
        ({
          docId: doc.id,
          chatCollection: "DMs",
          ...doc.data(),
        }) as Chat,
    );

    // Removes chats that the user isn't in !!!! VERY INSECURE !!!!
    // REPLACE WITH MAKING IT ONLY READ THE ONES THE USER IS ALLOWED IN
    dmList = dmList.filter(
      (chat) => chat.allowedUIDs.indexOf(`${user?.uid}`) >= 0,
    );
  }

  let messages: Array<Message> = $state([]);
  let currentChatDetails = $state({
    name: "",
    photo: "",
  });

  let messagesQuery: any = $state([]);
  let messagesRef: any = $state();

  async function openChat(chatOpened: Chat) {
    currentChatDetails.name = chatOpened.chatName;
    currentChatDetails.photo = chatOpened.photoURL;
    // Load the messages collection
    // Should load only the first 20 messages
    let messagesDb = await getDocs(
      query(
        collection(db, chatOpened.chatCollection, chatOpened.docId, "messages"),
        orderBy("timeStamp", "desc"),
        limit(20),
      ),
    );

    messagesRef = chatOpened;

    messagesQuery = await messagesQuery.concat(messagesDb.docs);

    // yadda yadda get the messages doc in the list
    messages = messagesDb.docs.map(
      (doc) =>
        ({
          ...doc.data(),
          docName: doc.id,
        }) as Message,
    );

    messages.sort((a, b) => a.timeStamp.seconds - b.timeStamp.seconds);

    await wait(30);
    scroll.scrollToBottom();
  }

  // Defines the element that is watched for scrolling
  let el = $state<HTMLElement>();

  // Defines what happens when the user scrolls up
  const scroll = new ScrollState({
    element: () => el,
    behavior: "smooth",
    onScroll(e) {
      if (scroll.arrived.top && scroll.progress.y == 0) {
        loadMoreMessages();
      }
    },
  });

  // Loads more chats when the user scrolls up
  async function loadMoreMessages() {
    let lastMessage = await messagesQuery[messagesQuery.length - 1];
    let newMessages = await getDocs(
      query(
        collection(
          db,
          messagesRef.chatCollection,
          messagesRef.docId,
          "messages",
        ),
        orderBy("timeStamp", "desc"),
        startAfter(lastMessage),
        limit(20),
      ),
    );

    let messagesToAdd = newMessages.docs.map(
      (doc) =>
        ({
          ...doc.data(),
          docName: doc.id,
        }) as Message,
    );

    for (var i = 0; i < messagesToAdd.length; i++) {
      messages.push(messagesToAdd[i]);
    }
    messagesQuery = await messagesQuery.concat(newMessages.docs);

    messages.sort((a, b) => a.timeStamp.seconds - b.timeStamp.seconds);
  }

  // Converts UNIX timestamps to actual readable dates
  function timestampToDate(stamp: Timestamp) {
    // new Date(stamp.seconds * 1000)
    let date = stamp.toDate();
    let dateString = date.toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      timeZoneName: "short",
    });
    return dateString;
  }

  // Creates a timestamp for this current moment
  async function createCurrentTimestamp() {
    // new Timestamp(Date.now() / 1000, 0)
    let stamp: Timestamp = Timestamp.now();
    return stamp;
  }

  // Creates a new chat
  async function newChat(chatCollection: "DMs" | "Group Chats") {
    await addDoc(collection(db, chatCollection), {
      allowedUIDs: [user?.uid],
      chatName: "",
      photoURL: "",
      owner: user?.uid,
    });
    console.log("Chat created");
    loadgChats();
    loadDmChats();
  }

  // Sends a message in the current chat
  async function sendMessage() {
    // chatCollection: "DMs" | "Group Chats",
    // chatDoc: string,
    // collection(db, chatCollection, chatDoc, "messages")
    let stamp = await createCurrentTimestamp();
    let docRef = await addDoc(collection(
          db,
          messagesRef.chatCollection,
          messagesRef.docId,
          "messages",
        ), {
      message: formMessage,
      timeStamp: stamp,
      uid: user?.uid,
    });

    messages.push({
      message: formMessage,
      timeStamp: stamp,
      uid: user?.uid,
      docName: docRef.id,
    } as Message);

    formMessage = "";

    document.getElementById("inputFocus")?.focus();
    await wait(30);
    scroll.scrollToBottom();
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

        <Button
          variant="outline"
          onclick={handleSubmit}
          class="btn w-full h-10"
        >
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

      <Separator class="mt-5 mb-2" />
      <p class="text-2xl">GROUP CHATS</p>
      {#each gcList as chat}
        <div>
          <Button
            class="flex gap-3 items-center outline p-2 h-12 w-full"
            onclick={() => openChat(chat)}
          >
            <Avatar.Root>
              <Avatar.Image src={chat.photoURL} alt={chat.chatName} />
              <Avatar.Fallback>{chat.chatName.substring(0, 1)}</Avatar.Fallback>
            </Avatar.Root>
            <p>{chat.chatName}</p>
          </Button>
        </div>
      {/each}
      <Button
        class="flex align-middle w-full"
        onclick={() => newChat("Group Chats")}>+</Button
      >

      <Separator class="mt-5 mb-2" />
      <p class="text-2xl">DMS</p>
      {#each dmList as chat}
        <div>
          <Button
            class="flex gap-3 items-center outline p-2 h-12 w-full"
            onclick={() => openChat(chat)}
          >
            <Avatar.Root>
              <Avatar.Image src={chat.photoURL} alt={chat.chatName} />
              <Avatar.Fallback>{chat.chatName.substring(0, 1)}</Avatar.Fallback>
            </Avatar.Root>
            <p>{chat.chatName}</p>
          </Button>
        </div>
      {/each}
      <Button class="flex align-middle w-full" onclick={() => newChat("DMs")}
        >+</Button
      >
    </div>
    <!-- CENTER PAGE -->
    <div class="flex flex-col min-h-lvh border w-full">
      <!-- Top bar -->
      <div class="flex items-center w-full h-15 border gap-4">
        <Avatar.Root class="ml-4">
          <Avatar.Image
            src={currentChatDetails.photo}
            alt={currentChatDetails.name}
          />
          <Avatar.Fallback
            >{currentChatDetails.name.substring(0, 1)}</Avatar.Fallback
          >
        </Avatar.Root>

        <p class="text-2xl">
          {currentChatDetails.name}
        </p>
      </div>
      <!-- Center content -->
      <div
        class="flex flex-col p-4 h-full overflow-y-auto scroll-smooth"
        bind:this={el}
      >
        {#each messages as message}
          {#if message.uid == user.uid}
            <!-- Message area -->
            <div class="flex justify-end w-full">
              <!-- Actual physical box -->
              <div class="flex flex-col outline rounded-2xl p-2">
                <!-- Pfp, other user data based on their UID -->
                <p>UID: {message?.uid}</p>
                <p>Message: {message?.message}</p>
                <p>timeStamp: {timestampToDate(message?.timeStamp)}</p>
              </div>
            </div>
          {:else}
            <div class="flex justify-start w-full">
              <!-- Actual physical box -->
              <div class="flex flex-col outline rounded-2xl p-2">
                <p>UID: {message?.uid}</p>
                <p>Message: {message?.message}</p>
                <p>timeStamp: {timestampToDate(message?.timeStamp)}</p>
              </div>
            </div>
          {/if}
        {/each}
      </div>
      <div class="justify-self-end w-full border h-25">
        <form onsubmit={sendMessage} class="flex w-full">
          <Input
            id="inputFocus"
            type="message"
            placeholder="Message"
            class="max-w-full"
            bind:value={formMessage}
          />
          <Button type="submit">Send</Button>
        </form>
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
