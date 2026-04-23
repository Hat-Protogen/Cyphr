<script lang="ts">
  //#region IMPORTS
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Separator } from "$lib/components/ui/separator/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { toast } from "svelte-sonner";

  import { fade, slide } from "svelte/transition";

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
  let passwordConfirm = $state("");

  async function handleSubmit() {
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, email, password);
        getUserData();
      } else {
        if (password == passwordConfirm) {
          await createUserWithEmailAndPassword(auth, email, password);
          // CREATE DOC, SET DETAILS
          // GIVE A TEMP USERNAME
          // IF THEY DON'T HAVE AN ACCOUNT, CREATE ONE
          const docRef = doc(db, "Accounts", `${user?.uid}`);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            return;
          } else {
            await setDoc(doc(db, "Accounts", `${user?.uid}`), {
              displayName: email.split("@")[0],
              friendUIDs: [],
              pfpURL: "",
              username: email.split("@")[0],
            });
          }
        } else {
          // Spawn passwords are not the same
          toast("Passwords are not the same!");
        }
      }
    } catch {
      toast("Invalid credentials");
    }
  }

  // Logs in with google
  async function handleGoogleSignIn() {
    await signInWithPopup(auth, googleProvider);
    getUserData();
    // CREATE DOC, SET DETAILS
    // IF THEY DON'T HAVE AN ACCOUNT, CREATE ONE

    const docRef = doc(db, "Accounts", `${user?.uid}`);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return;
    } else {
      await setDoc(doc(db, "Accounts", `${user?.uid}`), {
        displayName: user?.displayName,
        friendUIDs: [],
        pfpURL: user?.photoURL,
        username: `${user?.email?.split("@")[0]}`,
      });
    }
  }

  // Logs the user out
  async function handleLogout() {
    await signOut(auth);
  }

  async function changeDisplay() {}

  async function changeUsername() {}

  async function changePfp() {}

  onMount(async () => {
    console.clear();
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
        loadDmChats();
      } else {
        console.error("Attempted to access user without account document.");
      }
    } else {
      console.log("User is null");
    }
  }
  //#endregion

  // Little wait function
  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  type Chat = {
    allowedUIDs: Array<string>;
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

  let formMessage: string = $state("");

  let gcList: Array<Chat> = $state([]);
  let dmList: Array<Chat> = $state([]);

  async function loadgChats() {
    let gcCollection = collection(db, "Group Chats");
    let gchatsSnapshot = await getDocs(gcCollection);

    gcList = await gchatsSnapshot.docs.map(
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

    $state.snapshot(gcList);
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
  // Some details of the current chat to be used by other functions or parts
  let currentChatDetails = $state({
    name: "",
    photo: "",
    users: [""],
    docid: "",
  });

  let messagesQuery: any = $state([]);
  let messagesRef: any = $state();

  let cachedUsers: any = $state([]);
  let usersInChat: any = $state([]);
  let cachedMessages: any = $state([]);

  async function openChat(chatOpened: Chat) {
    // For loop through cache, checking doc ids, if one matches, use the next index for the messages in that chat
    // close previous listener??

    currentChatDetails.name = chatOpened.chatName;
    currentChatDetails.photo = chatOpened.photoURL;
    currentChatDetails.docid = chatOpened.docId;
    currentChatDetails.users = chatOpened.allowedUIDs;
    messagesRef = chatOpened;

    console.log("Opened " + currentChatDetails.docid);
    console.log($state.snapshot(cachedMessages));
    let loaded = false;
    usersInChat = chatOpened.allowedUIDs;
    for (var i = 0; i < cachedMessages.length; i += 2) {
      if (cachedMessages[i] == chatOpened.docId) {
        messages = cachedMessages[i + 1];
        console.log("LOADED CACHED MESSAGES");
        loaded = true;

        await wait(200);
        scroll.scrollToBottom();
      }
    }

    if (loaded) {
      return;
    } else {
      messages = [];
      let usersInChat = chatOpened.allowedUIDs;

      for (var i = 0; i < usersInChat.length; i++) {
        if (
          cachedUsers.findIndex((obj: any) => obj.id === usersInChat[i]) == -1
        ) {
          let userDoc = await getDoc(doc(db, "Accounts", `${usersInChat[i]}`));
          if (userDoc.exists()) {
            let data = userDoc.data();
            data.id = usersInChat[i];
            cachedUsers.push(data);
          }
        }
      }

      // open listener
      const unsub = onSnapshot(
        // Query for what it wants to load
        query(
          collection(
            db,
            chatOpened.chatCollection,
            chatOpened.docId,
            "messages",
          ),
          orderBy("timeStamp", "desc"),
          limit(20),
        ),
        async (snapshot) => {
          messagesQuery = messagesQuery.concat(snapshot.docs);
          // What it will do every time a new thing is added to that query
          snapshot.docChanges().forEach((change) => {
            // Need to make sure the changes are from the CURRENT DOC to add
            // Somehow give each snapshot an ID
            if (
              change.type === "added" &&
              chatOpened.docId == currentChatDetails.docid
            ) {
              messages.push(change.doc.data() as Message);
              console.log("MESSAGE LOADED");
              messages.sort(
                (a, b) => a.timeStamp.seconds - b.timeStamp.seconds,
              );
              for (var i = 0; i < cachedMessages.length; i += 2) {
                if (cachedMessages[i] == chatOpened.docId) {
                  cachedMessages[i + 1] = messages;
                }
              }
              scroll.scrollToBottom();
              // Even if the chat isn't open, it'll add it to that chats cache
              // LATER - HIGHLIGHT THE CHAT BECAUSE IT HAS UNREAD MESSAGES
            } else if (chatOpened.docId != currentChatDetails.docid) {
              let newMessage = change.doc.data() as Message;
              for (var i = 0; i < cachedMessages.length; i += 2) {
                if (cachedMessages[i] == chatOpened.docId) {
                  cachedMessages[i + 1].push(newMessage);
                  console.log(
                    "Added new message to cache for: " + chatOpened.docId,
                  );
                }
              }
            }
          });
        },
      );

      messages.sort((a, b) => a.timeStamp.seconds - b.timeStamp.seconds);

      await wait(200);
      scroll.scrollToBottom();

      cachedMessages.push(chatOpened.docId);
      cachedMessages.push(messages);
    }
  }

  // Defines the element that is watched for scrolling
  let el = $state<HTMLElement>();

  // Defines what happens when the user scrolls up
  const scroll = new ScrollState({
    element: () => el,
    behavior: "smooth",
    onScroll(e) {
      if (scroll.arrived.top) {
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
      console.log("MESSAGE LOADED FROM SCROLL");
    }

    messagesQuery = await messagesQuery.concat(newMessages.docs);

    messages.sort((a, b) => a.timeStamp.seconds - b.timeStamp.seconds);

    // Adds the new messages to the cache
    for (var i = 0; i < cachedMessages.length; i += 2) {
      if (cachedMessages[i] == currentChatDetails.docid) {
        cachedMessages[i + 1] = messages;
      }
    }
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

  let newChatName = $state();
  let newChatPhoto = $state();
  // Creates a new chat
  async function newChat(chatCollection: "DMs" | "Group Chats") {
    if (newChatPhoto == undefined) {
      newChatPhoto = "";
    }
    let newChatRef = await addDoc(collection(db, chatCollection), {
      allowedUIDs: [user?.uid],
      chatName: newChatName,
      photoURL: newChatPhoto,
      owner: user?.uid,
    });

    let stamp = await createCurrentTimestamp();
    await addDoc(collection(newChatRef, "messages"), {
      message: `User ${user?.uid} created this chat @ ${timestampToDate(stamp)}`,
      timeStamp: stamp,
      uid: user?.uid,
    });

    newChatName = "";
    newChatPhoto = "";
    toast("Created new chat");
    console.log("Chat created");

    loadgChats();
    loadDmChats();
  }

  // Delete a chat
  async function deleteChat() {}

  // Changes who has group chat controls (add member, delete)
  async function changeChatOwner() {}

  // Adds a member to the current chat
  async function addMember() {}

  // Changes the current chat's name
  async function changeChatName() {}

  // Changes the current chat's photo
  async function changeChatPhoto() {}

  // Sends a message in the current chat
  async function sendMessage() {
    if (formMessage.trim() != "") {
      let stamp = await createCurrentTimestamp();
      let docRef = await addDoc(
        collection(
          db,
          messagesRef.chatCollection,
          messagesRef.docId,
          "messages",
        ),
        {
          message: formMessage,
          timeStamp: stamp,
          uid: user?.uid,
        },
      );

      formMessage = "";

      document.getElementById("inputFocus")?.focus();
      await wait(30);
      scroll.scrollToBottom();
    }

    document.getElementById("inputFocus")?.focus();
  }

  let editingMessage = $state();
  let editedMessageContent = $state();
  // Edit message
  async function editMessage(){

  }
</script>

<svelte:head>
  {#if currentChatDetails.name != ""}
    <title>Cyphr - {currentChatDetails.name}</title>
  {:else}
    <title>Cyphr</title>
  {/if}
  {#if currentChatDetails.photo != ""}
    <link rel="icon" href={currentChatDetails.photo} />
  {:else}
  <!-- Default icon -->
    <link rel="icon" href={"https://lh3.googleusercontent.com/a/ACg8ocJeGEy72RSZoqN7K8gtWT3N_3A6QnFg5zmSPbmje-YfxpB7mr8=s96-c"}/>
  {/if}
  
</svelte:head>



<!-- LOGGED OUT -->
{#if user === null}
  <div class="flex justify-between" in:fade={{duration: 400}}  out:fade={{duration: 400}}>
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
        {#if mode !== "login"}
          <input
            type="password"
            placeholder="Confirm password"
            bind:value={passwordConfirm}
            class="input border-2 w-full rounded-lg h-10"
          />
        {/if}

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
  <div class="flex w-full h-dvh justify-between" in:fade={{duration: 600}} out:fade={{duration: 200}}>
    <!-- LEFT SIDEBAR -->
    <div class="h-dvh w-120 border p-4 overflow-y-scroll">
      <!-- USER -->
      <div class="flex gap-2 items-center">
        <!-- MAKE THE USER A BUTTON SO THEY CAN EDIT THEIR DETAILS -->
        <Avatar.Root>
          <Avatar.Image src={user?.photoURL} alt={user.displayName} />
          <Avatar.Fallback>{user?.displayName?.substring(0, 1)}</Avatar.Fallback
          >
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
            class="flex outline p-2 min-h-12 h-auto w-full bg-input" variant="outline"
            onclick={() => openChat(chat)}
          >
            <div class="flex place-items-start items-center w-full gap-3">
              <Avatar.Root>
                <Avatar.Image src={chat?.photoURL} alt={chat?.chatName} />
                <Avatar.Fallback
                  >{chat?.chatName?.substring(0, 1)}</Avatar.Fallback
                >
              </Avatar.Root>
              <p class="text-left wrap-anywhere min-w-0 h-fit text-wrap text-sidebar-accent-foreground">
                {chat.chatName}
              </p>
            </div>
          </Button>
        </div>
      {/each}
      <Dialog.Root>
        <Dialog.Trigger class="w-full"
          ><Button class="flex align-middle w-full" type="button">+</Button
          ></Dialog.Trigger
        >
        <Dialog.Content>
          <form onsubmit={() => newChat("Group Chats")}>
            <Dialog.Header class="flex flex-col gap-2">
              <Dialog.Title>Create new chat</Dialog.Title>
              <Dialog.Description class="flex flex-col gap-2">
                <Input
                  type="chatName"
                  class=""
                  bind:value={newChatName}
                  placeholder="Chat name"
                />
                <Input
                  type="url"
                  class=""
                  bind:value={newChatPhoto}
                  placeholder="Chat photo url (space for none)"
                />
                <div class="flex flex-row justify-between w-full">
                  <Dialog.Close
                    ><Button type="submit" class="h-15">Create chat</Button
                    ></Dialog.Close
                  >
                  <Dialog.Close>Cancel</Dialog.Close>
                </div>
              </Dialog.Description>
            </Dialog.Header>
          </form>
        </Dialog.Content>
      </Dialog.Root>

      <Separator class="mt-5 mb-2" />
      <p class="text-2xl">DMS - WIP</p>
      {#each dmList as chat}
        <div>
          <Button
            class="flex gap-3 items-center outline p-2 h-12 w-full"
            onclick={() => openChat(chat)}
          >
            <Avatar.Root>
              <Avatar.Image src={chat?.photoURL} alt={chat?.chatName} />
              <Avatar.Fallback
                >{chat?.chatName?.substring(0, 1)}</Avatar.Fallback
              >
            </Avatar.Root>
            <p>{chat.chatName}</p>
          </Button>
        </div>
      {/each}
      <!-- <Button class="flex align-middle w-full" onclick={() => newChat("DMs")}
        >+</Button
      > -->
    </div>
    <!-- CENTER PAGE -->
    <div class="flex flex-col min-h-lvh border w-full">
      <!-- Top bar -->
      <div class="flex items-center w-full min-h-15 h-auto p-2 border gap-4">
        <Avatar.Root class="ml-4">
          <Avatar.Image
            src={currentChatDetails.photo}
            alt={currentChatDetails.name}
          />
          <Avatar.Fallback
            >{currentChatDetails.name.substring(0, 1)}</Avatar.Fallback
          >
        </Avatar.Root>

        <p class="text-2xl text-wrap m-4 wrap-anywhere">
          {currentChatDetails.name}
        </p>
      </div>
      <!-- Center content -->
      <div
        class="flex flex-col p-4 h-full overflow-y-auto scroll-smooth"
        bind:this={el}
      >
        {#each messages as message, i}
          {#if message.uid == user.uid}
            <!-- Sets it to the right side if it was sent by the user -->
            <div class="flex justify-end w-full">
              <!-- Container for the entire message box -->
              <div
                class="flex flex-col outline w-100 rounded-2xl p-2 items-end gap-1"
                in:fade|global={{ delay: i * 20, duration: 600 }}
                out:fade|global={{ delay: i * 10, duration: 400 }}
              >
                <!-- Container for the top bar (timestamp, username, pfp, etc) -->
                <div
                  class="flex gap-2 items-center self-end justify-between w-full"
                >
                  <p class="text-gray-500 text-xs">
                    {timestampToDate(message?.timeStamp)}
                  </p>
                  <div class="flex gap-2 items-center">
                    <p class="text-sm">
                      {cachedUsers[
                        cachedUsers.findIndex(
                          (obj: any) => obj.id === message?.uid,
                        )
                      ].displayName}
                    </p>
                    <p class="text-gray-500 text-xs">
                      @{cachedUsers[
                        cachedUsers.findIndex(
                          (obj: any) => obj.id === message?.uid,
                        )
                      ].username}
                    </p>
                    <Avatar.Root class="scale-75">
                      <Avatar.Image
                        src={user.photoURL}
                        alt={user.displayName}
                      />
                      <Avatar.Fallback
                        >{user.displayName?.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                  </div>
                </div>
                <!-- Actual message -->
                <p
                  class="self-start font-bold text-left wrap-break-word max-w-full"
                >
                  {message?.message}
                </p>
              </div>
            </div>
          {:else}
            <!-- Sets it to the left side if it was not sent by the user -->
            <div class="flex justify-start w-full">
              <!-- Container for the entire message box -->
              <div
                class="flex flex-col outline w-100 rounded-2xl p-2 items-start gap-1"
                in:fade|global={{ delay: i * 20, duration: 600 }}
                out:fade|global={{ delay: i * 10, duration: 400 }}
              >
                <!-- Container for the top bar (timestamp, username, pfp, etc) -->
                <div
                  class="flex gap-2 items-center self-start justify-between w-full"
                >
                  <div class="flex gap-2 items-center">
                    <p class="text-sm">
                      {cachedUsers[
                        cachedUsers.findIndex(
                          (obj: any) => obj.id === message?.uid,
                        )
                      ].displayName}
                    </p>
                    <p class="text-gray-500 text-xs">
                      @{cachedUsers[
                        cachedUsers.findIndex(
                          (obj: any) => obj.id === message?.uid,
                        )
                      ].username}
                    </p>
                    <Avatar.Root class="scale-75">
                      <Avatar.Image
                        src={cachedUsers[
                          cachedUsers.findIndex(
                            (obj: any) => obj.id === message?.uid,
                          )
                        ].photoURL}
                        alt={cachedUsers[
                          cachedUsers.findIndex(
                            (obj: any) => obj.id === message?.uid,
                          )
                        ].displayName}
                      />
                      <Avatar.Fallback
                        >{cachedUsers[
                          cachedUsers.findIndex(
                            (obj: any) => obj.id === message?.uid,
                          )
                        ].displayName?.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                  </div>
                  <p class="text-gray-500 text-xs">
                    {timestampToDate(message?.timeStamp)}
                  </p>
                </div>
                <!-- Acutal message -->
                <p
                  class="self-end font-bold text-right wrap-break-word max-w-full"
                >
                  {message?.message}
                </p>
              </div>
            </div>
          {/if}
        {/each}
      </div>
      <div class="justify-self-end w-full border h-25">
        <form onsubmit={sendMessage} class="flex w-full h-full items-center">
          <Input
            id="inputFocus"
            type="message"
            placeholder="Message"
            class="max-w-full h-15"
            bind:value={formMessage}
            autocomplete="off"
          />
          <Button type="submit" class="h-15">Send</Button>
        </form>
      </div>
    </div>
    <!-- RIGHT SIDEBAR -->
    <div class="flex-col h-full min-w-75 border p-4 gap-20">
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
      <!-- CENTER SIDEBAR CONTENT (USERS IN THE CURRENT CHAT, CHAT SETTINGS) -->
      <!-- SETTINGS -->
      <!-- DIALOG FOR PEOPLE -->
      <!-- (RECOMMEND FRIENDS, THEN ABLE TO USE USERNAMES) -->
      <Button>+ People</Button>
      <!-- CONFIRMATION DIALOG -->
      <!-- (Type the chat name to confirm) -->
      <Button>Delete chat</Button>

      <!-- USERS -->
      {#each usersInChat as user}
        <div></div>
      {/each}
      <div></div>
    </div>
  </div>
{/if}
