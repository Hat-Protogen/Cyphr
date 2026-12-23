<script lang="ts">
  //#region IMPORTS
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import * as HoverCard from "$lib/components/ui/hover-card/index.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Separator } from "$lib/components/ui/separator/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { toast } from "svelte-sonner";
  import { ScrollArea } from "$lib/components/ui/scroll-area/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";

  import { fade } from "svelte/transition";

  // Firebase authentication(sign in, create new, sign in with google)
  import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    signOut,
    onAuthStateChanged,
    type User,
    type Unsubscribe,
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
    arrayUnion,
    arrayRemove,
    where,
  } from "firebase/firestore";

  import { onDestroy, onMount } from "svelte";

  import {
    SunIcon,
    MoonIcon,
    Eye,
    EyeClosed,
    House,
    Users,
    Crown,
    EllipsisVertical,
    Check,
    X,
    Reply,
  } from "@lucide/svelte";
  import { toggleMode } from "mode-watcher";

  import { ScrollState } from "runed";
  //#endregion

  //#region USER LOGIN
  let user: User | null | undefined = $state(undefined);

  // Handles setting user variable stuff whenever they log in
  onAuthStateChanged(auth, (u) => {
    user = u;
    console.log("User logged in.");
    console.log(user, user?.uid);
    getUserData();
  });

  let mode: "login" | "register" = $state("login");
  let passwordShow = $state(false);

  let email = $state("");
  let password = $state("");
  let passwordConfirm = $state("");
  const invalidChars = [
    "<",
    ">",
    ";",
    ":",
    "'",
    '"',
    "/",
    "\\",
    "[",
    "]",
    "|",
    " ",
  ];

  // Logs in user with an email and password
  async function handlePasswordLogin() {
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, email, password);
        getUserData();
      } else {
        if (password == passwordConfirm) {
          if (
            !invalidChars.some((char) => password.includes(char)) &&
            !invalidChars.some((char) => email.includes(char))
          ) {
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
                pfpUrl: "",
                username: email.split("@")[0],
                inboundRequests: [],
              });
            }
          } else {
            toast(
              "Password/Email contain invalid characters! (< > ; : ' \" / \\ [ ] | )",
            );
          }
        } else {
          // Spawn passwords are not the same
          toast("Passwords are not the same!");
        }
      }
    } catch {
      toast("Invalid credentials or other error occurred");
      console.error("Invalid credentials or other error occurred");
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
        pfpUrl: user?.photoURL,
        username: `${user?.email?.split("@")[0]}`,
        inboundRequests: [],
      });
    }
  }

  // Logs the user out
  async function handleLogout() {
    await signOut(auth);
  }

  let newDisplay = $state("");

  // Changes the users database display name
  async function changeDisplay() {
    if (
      newDisplay.trim() !== "" &&
      newDisplay != userData?.displayName &&
      userData != undefined
    ) {
      await setDoc(
        doc(db, "Accounts", userData.uid),
        { displayName: newDisplay },
        { merge: true },
      );
      userData.displayName = newDisplay;
      toast("Changed display name");
      newDisplay = "";
    } else {
      toast("Cannot use invalid characters");
      return;
    }
  }

  let newUser = $state("");
  // Changes the users database username
  async function changeUsername() {
    if (
      newUser.trim() !== "" &&
      newUser != userData?.username &&
      userData != undefined
    ) {
      if (!invalidChars.some((char) => newUser.trim().includes(char))) {
        const q = query(
          collection(db, "Accounts"),
          where("username", "==", newUser),
          limit(1), // Only fetch one document to save resources
        );

        const querySnapshot = await getDocs(q);

        // .empty returns true if no documents match the criteria
        if (querySnapshot.empty) {
          await setDoc(
            doc(db, "Accounts", userData.uid),
            { username: newUser },
            { merge: true },
          );
          userData.username = newUser;
          toast("Changed username");
          newUser = "";
        } else {
          toast("Username is taken");
        }
      } else {
        toast("Cannot use invalid characters");
        return;
      }
    }
  }

  let newPfp = $state("");
  // Changes the users database pfp
  async function changePfp() {
    if (
      newPfp.trim() !== "" &&
      newPfp != userData?.pfpUrl &&
      userData != undefined
    ) {
      await setDoc(
        doc(db, "Accounts", userData.uid),
        { pfpUrl: newPfp },
        { merge: true },
      );
      userData.pfpUrl = newPfp;
      toast("Changed username");
      newPfp = "";
    }
  }

  let userData: databaseUser | undefined = $state();

  // Gets the users other general data from the database (username, pfp, display name, etc)
  async function getUserData() {
    if (user != null) {
      let docRef = doc(db, "Accounts", `${user?.uid}`);
      if (docRef !== null) {
        let snapshot = await getDoc(docRef);

        let data = snapshot.data();

        userData = snapshot.data() as databaseUser;
        userData.uid = user?.uid;
        userData.pfpUrl = userData.pfpUrl;

        // LOAD CURRENT USERS SETTINGS
        // CREATE A LISTENER FOR THE USERS DATA AS IT CHANGES
        // (SPECIFICALLY FOR INBOUND FRIEND REQUESTS)
        for (var i = 0; i < userData.inboundRequests.length; i++) {
          cacheUser(userData.inboundRequests[i]);
        }

        loadgChats();
        loadDmChats();
      } else {
        console.error("Attempted to access user without account document.");
      }
    } else {
      console.error("User is null");
    }
  }
  //#endregion

  // Little wait function
  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  let currentMoment: any = $state();
  let isMobile = $state(false);
  let defaultFontSize = "18px";

  // General load/start function
  onMount(async () => {
    // Keeps console clear between runs
    console.clear();
    // Checks if the user is on mobile
    if (window.matchMedia("(any-hover:none)").matches) {
      isMobile = true;
    } else {
      isMobile = false;
    }

    // Set user as online WIP


    // Increments every second, used for timestamping messages
    // So messages can say 1s ago, 2s ago, etc.
    while (true) {
      await wait(1000);
      currentMoment = Timestamp.now().seconds;
    }
  });

  // How users are stored in the database (somewhat)
  type databaseUser = {
    displayName: string;
    friendUIDs: Array<string>;
    inboundRequests: Array<string>;
    pfpUrl: string;
    username: string;
    uid: string;
  };

  // How chats are stored in the database (somewhat)
  type Chat = {
    allowedUIDs: Array<string>;
    chatName: string;
    docId: any;
    photoURL: string;
    owner: string;
    chatCollection: string;
  };

  // How messages are stored in the database (again somewhat)
  type Message = {
    uid: string;
    message: string;
    timeStamp: Timestamp;
    replyTo: string;
    docName: string;
    replyData: Message;
    chatId: string;
  };

  let gcList: Array<Chat> = $state([]);
  let dmList: Array<Chat> = $state([]);

  // Loads all of a users groupchats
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
    // Query what chats the user is in and then read those
    // Onsnapshot chats to automatically add new ones

    // Removes chats that the user isn't in !!!! VERY INSECURE !!!!
    // REPLACE WITH MAKING IT ONLY READ THE ONES THE USER IS ALLOWED IN
    gcList = gcList.filter(
      (chat) => chat.allowedUIDs.indexOf(`${user?.uid}`) >= 0,
    );

    $state.snapshot(gcList);
  }

  // Loads all DMS the user is in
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

  // Messages of the current chat
  let messages: Array<Message> = $state([]);
  // Some details of the current chat to be used by other functions or parts
  let currentChatDetails = $state({
    name: "",
    photo: "",
    users: [""],
    docid: "",
    owner: "",
    collection: "",
  });

  // What the center page is, whether it be home, a chat, or friends
  let centerPageMode: "friends" | "chat" | "home" = $state("home");

  // Reference to the query that loaded the messages
  let messagesQuery: any = $state([]);

  // Reference to the current messages collection
  let messagesRef: any = $state();

  // Whenever a user is interacted with (i.e they were in a group chat, friends list, etc.) store their data
  // Prevents having to read a users data every time you open a group chat with them
  // Does not use actual browser cache, just temporarily caches their data
  async function cacheUser(uid: string) {
    if (cachedUsers.findIndex((obj: databaseUser) => obj.uid == uid) == -1) {
      let userDoc = await getDoc(doc(db, "Accounts", `${uid}`));
      if (userDoc.exists()) {
        let data = userDoc.data();
        let dataToType: databaseUser = data as databaseUser;
        dataToType.uid = uid;
        cachedUsers.push(dataToType);
      }
    }

    let tempList = $state(new Set());

    let filteredArr = cachedUsers.filter((el) => {
      const duplicate = tempList.has(el.uid);
      tempList.add(el.uid);
      return !duplicate;
    });

    cachedUsers = filteredArr;
  }

  // CREATE A LISTENER FOR ALL OF THEM FOR WHEN THEIR OUTBOUND DATA CHANGES (NAME, USERNAME, BIO, ETC)
  // "Cache" of all of the users interacted with
  let cachedUsers: databaseUser[] = $state([]);

  // List of all of the users in the current chat
  let usersInChat: string[] = $state([]);

  // Caches all friends and people sending friend requests
  async function fetchUsers() {
    // fetch friends
    if (userData != undefined) {
      for (var i = 0; i < userData?.friendUIDs.length; i++) {
        await cacheUser(userData?.friendUIDs[i]);
      }
    }

    if (userData != undefined) {
      for (var i = 0; i < userData?.inboundRequests.length; i++) {
        await cacheUser(userData?.inboundRequests[i]);
      }
    }

    // then comb through chats and grab those for cache (later)
  }

  // "Cache" of all the messages in all of the opened chats
  let cachedMessages: any = $state([]);

  // Opens the home page, resets chat details as no chat is active
  async function openHome() {
    currentChatDetails = {
      name: "",
      photo: "",
      users: [""],
      docid: "",
      owner: "",
      collection: "",
    };

    centerPageMode = "home";
  }

  // Opens the friends page, resets chat details as no chat is active
  async function openFriends() {
    currentChatDetails = {
      name: "",
      photo: "",
      users: [""],
      docid: "",
      owner: "",
      collection: "",
    };

    await fetchUsers();

    centerPageMode = "friends";
  }

  // Equivalent of "offmount", when the site closes
  onDestroy(() => {
    console.log("bye");
    // Closes all snapshot listeners
    unsubs.forEach((unsub) => unsub());
    unsubs = [];
  });

  let unsubs: Unsubscribe[] = $state([]);

  // Opens a chat
  async function openChat(chatOpened: Chat) {
    // Sets some of the current details of the chat

    replyingMessage = "";
    replyData = {} as Message;

    // Sets the active chat details to the chosen chat details
    centerPageMode = "chat";
    currentChatDetails.name = chatOpened.chatName;
    currentChatDetails.photo = chatOpened.photoURL;
    currentChatDetails.docid = chatOpened.docId;
    currentChatDetails.users = chatOpened.allowedUIDs;
    currentChatDetails.collection = chatOpened.chatCollection;
    currentChatDetails.owner = chatOpened.owner;

    messagesRef = chatOpened;

    console.log("Opened " + currentChatDetails.docid);
    console.log("Messages ", $state.snapshot(cachedMessages));
    let loaded = false;

    usersInChat = chatOpened.allowedUIDs;

    // Caches all of the users in said chat
    for (var i = 0; i < usersInChat.length; i++) {
      await cacheUser(usersInChat[i]);
    }

    // Adds the NEW messages to the current chat's messages, or a chats cached messages, prevents duplicates/adding over and over
    for (var i = 0; i < cachedMessages.length; i += 2) {
      if (cachedMessages[i] == chatOpened.docId) {
        let tempList = $state(new Set());
        let filteredArr = await cachedMessages[i + 1].filter((el: Message) => {
          const duplicate = tempList.has(el.docName);
          tempList.add(el.docName);
          return !duplicate;
        });

        cachedMessages[i + 1] = await filteredArr;
        cachedMessages[i + 1].sort(
          (a: Message, b: Message) => a.timeStamp.seconds - b.timeStamp.seconds,
        );
        await cachedMessages[i + 1].filter((message: Message) => {
          message.chatId == chatOpened.docId;
        });

        messages = cachedMessages[i + 1];
        tempList = new Set();
        filteredArr = await messages.filter((el: Message) => {
          const duplicate = tempList.has(el.docName);
          tempList.add(el.docName);
          return !duplicate;
        });

        messages = await filteredArr;

        console.log("LOADED CACHED MESSAGES");
        loaded = true;

        await wait(200);
        scroll.scrollToBottom();
        console.log(messages);
      }
    }

    // Opens a snapshot for message data ONCE, to prevent multiple listeners running at the same time for a chat
    if (loaded) {
      return;
    } else {
      messages = [];
      let usersInChat = chatOpened.allowedUIDs;

      // open listener
      let unsub = await onSnapshot(
        // Query for what it wants to load (first 20 messages)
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
          snapshot.docChanges().forEach(async (change) => {
            if (
              change.type === "added" &&
              chatOpened.docId == currentChatDetails.docid
            ) {
              // New message in the current chat
              await cacheUser((change.doc.data() as Message).uid);
              let docData = {
                docName: change.doc.id,
                ...change.doc.data(),
                chatId: chatOpened.docId,
              } as Message;
              if (docData.replyTo) {
                docData.replyData = (await getReplyData(
                  docData.replyTo,
                )) as Message;
              }

              messages.push(docData);
              console.log("MESSAGE LOADED");
              messages.sort(
                (a, b) => a.timeStamp.seconds - b.timeStamp.seconds,
              );
              for (var i = 0; i < cachedMessages.length; i += 2) {
                if (cachedMessages[i] == chatOpened.docId) {
                  cachedMessages[i + 1] = messages;
                }
              }

              if ((scroll.y / scroll.progress.y) * 100 - scroll.y < 600) {
                await wait(200);
                scroll.scrollToBottom();
              }
              // Even if the chat isn't open, it'll add it to that chats cache
              // LATER - HIGHLIGHT THE CHAT BECAUSE IT HAS UNREAD MESSAGES
            } else if (
              change.type === "added" &&
              chatOpened.docId != currentChatDetails.docid
            ) {
              // New message in a non-opened chat
              await cacheUser((change.doc.data() as Message).uid);
              let newMessage = {
                docName: change.doc.id,
                ...change.doc.data(),
                chatId: chatOpened.docId,
              } as Message;
              if (newMessage.replyTo) {
                newMessage.replyData = (await getReplyData(
                  newMessage.replyTo,
                )) as Message;
              }
              for (var i = 0; i < cachedMessages.length; i += 2) {
                if (cachedMessages[i] == chatOpened.docId) {
                  cachedMessages[i + 1].push(newMessage);
                  console.log(
                    "Added new message to cache for: " + chatOpened.docId,
                  );
                }
              }
            // Finds the edited message and well, edits it
            } else if (change.type === "modified") {
              if (chatOpened.docId == currentChatDetails.docid) {
                for (var i = 0; i < cachedMessages.length; i += 2) {
                  if (cachedMessages[i] == chatOpened.docId) {
                    let editedIndex = cachedMessages[i + 1].findIndex(
                      (obj: Message) => obj.docName == change.doc.id,
                    );
                    if (editedIndex != -1) {
                      cachedMessages[i + 1][editedIndex] = {
                        docName: change.doc.id,
                        ...change.doc.data(),
                        chatId: chatOpened.docId,
                      } as Message;
                    }
                    messages = cachedMessages[i + 1];
                  }
                }
              } else if (chatOpened.docId != currentChatDetails.docid) {
                for (var i = 0; i < cachedMessages.length; i += 2) {
                  if (cachedMessages[i] == chatOpened.docId) {
                    let editedIndex = cachedMessages[i + 1].findIndex(
                      (obj: Message) => obj.docName == change.doc.id,
                    );
                    if (editedIndex != -1) {
                      cachedMessages[i + 1][editedIndex] = {
                        docName: change.doc.id,
                        ...change.doc.data(),
                        chatId: chatOpened.docId,
                      } as Message;
                    }
                  }
                }
              }
            } else if (change.type === "removed") {
              if (chatOpened.docId == currentChatDetails.docid) {
                // remove from cache, remove from current messagescoo
              } else if (chatOpened.docId != currentChatDetails.docid) {
                // remove from cache
              }
            }
          });
        },
      );

      // List of listeners that need to be closed when the app is closed
      unsubs.push(unsub);

      // Sort by time messages are sent
      await messages.sort((a, b) => a.timeStamp.seconds - b.timeStamp.seconds);

      let tempList2 = new Set();
      let filteredArr = await messages.filter((el: Message) => {
        const duplicate = tempList2.has(el.docName);
        tempList2.add(el.docName);
        return !duplicate;
      });

      messages = await filteredArr;
      await messages.filter((message) => {
        message.chatId == chatOpened.docId;
      });

      cachedMessages.push(chatOpened.docId);
      cachedMessages.push(messages);

      await wait(400);
      scroll.scrollToBottom();
    }
  }

  // Defines the element that scroll controls go to (for forced scrolling)
  let el = $state<HTMLElement>();

  // Defines what happens when the user scrolls up
  const scroll = new ScrollState({
    element: () => el,
    behavior: "smooth",
    onScroll(e) {
      let oldMax = (scroll.y / scroll.progress.y) * 100;
      if (scroll.arrived.top) {
        loadMoreMessages();
        let newMax = (scroll.y / scroll.progress.y) * 100;
        scroll.scrollTo(undefined, oldMax - newMax);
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
      await cacheUser(messagesToAdd[i].uid);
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

    // Loads all the users from the messages - WIP
  }

  // Converts UNIX timestamps to actual readable dates
  function timestampToDate(stamp: Timestamp) {
    // new Date(stamp.seconds * 1000)
    let date = stamp.toDate();
    let dateString = date.toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    return dateString;
  }

  // Creates a timestamp for this current moment
  async function createCurrentTimestamp() {
    // new Timestamp(Date.now() / 1000, 0)
    let stamp: Timestamp = Timestamp.now();
    return stamp;
  }

  // What will become the new chat's name and photo
  let newChatName = $state("");
  let newChatPhoto = $state("");

  // Creates a new chat
  async function newChat(chatCollection: "DMs" | "Group Chats") {
    if (newChatName != "") {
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
      toast("Chat created");

      loadgChats();
      loadDmChats();
    }
  }

  // Delete a chat
  let deleteChatNameConfirm = $state("");
  async function deleteChat(chatToDelete: any) {
    if (deleteChatNameConfirm == chatToDelete.chatName) {
      await deleteDoc(doc(db, chatToDelete.chatCollection, chatToDelete.docId));
      toast("Chat deleted");
      for (var i = 0; i < gcList.length; i++) {
        if (gcList[i].docId == chatToDelete.docId) {
          gcList.splice(i, 1);
        }
      }
      centerPageMode = "home";
    } else {
      toast("Chat name typed incorrectly");
    }
  }

  // Changes who has group chat controls (add member, delete)
  async function changeChatOwner() {}

  // When given a username, find that users document, since docs are named by uid
  async function usernameToDoc(username: string) {
    let q = query(
      collection(db, "Accounts"),
      where("username", "==", username),
      limit(1),
    );
    let userDoc = await getDocs(q);

    if (userDoc !== null) {
      let user = userDoc.docs.map(
        (doc) =>
          ({
            ...doc.data(),
            uid: doc.id,
          }) as databaseUser,
      );

      return user[0];
    } else {
      console.error("User doc not found");
      return null;
    }
  }

  let newMember: string = $state("");
  // Adds a member to the current chat
  async function addMember(username: string) {
    // Convert username to a uid
    let userFromDatabase = await usernameToDoc(username);

    if (userFromDatabase != null) {
      for (var i = 0; i < currentChatDetails.users.length; i++) {
        if (currentChatDetails.users[i] == userFromDatabase.uid) {
          toast("User already in chat");
          return;
        }
      }

      let memberId = userFromDatabase.uid;

      await updateDoc(
        doc(db, currentChatDetails.collection, currentChatDetails.docid),
        { allowedUIDs: arrayUnion(memberId) },
      );
      currentChatDetails.users.push(memberId);
      for (var i = 0; i < currentChatDetails.users.length; i++) {
        if (
          cachedUsers.findIndex(
            (obj: databaseUser) => obj.uid == currentChatDetails.users[i],
          ) == -1
        ) {
          let userDoc = await getDoc(
            doc(db, "Accounts", `${currentChatDetails.users[i]}`),
          );
          if (userDoc.exists()) {
            let data = userDoc.data();
            let dataToType: databaseUser = data as databaseUser;
            dataToType.uid = currentChatDetails.users[i];
            cachedUsers.push(dataToType);
          }
        }
      }
      formMessage =
        userData?.displayName +
        " added user " +
        userFromDatabase.displayName +
        " to the chat.";
      sendMessage();
      newMember = "";
    } else {
      toast("User with username " + username + " not found.");
      newMember = "";
    }
  }

  // Removes a member from the current chat
  async function removeMember(member: databaseUser) {
    await updateDoc(
      doc(db, currentChatDetails.collection, currentChatDetails.docid),
      {
        allowedUIDs: arrayRemove(member.uid),
      },
    );

    if (currentChatDetails.users.indexOf(member.uid) != -1) {
      currentChatDetails.users.splice(
        currentChatDetails.users.indexOf(member.uid),
        1,
      );
    }

    formMessage =
      userData?.displayName +
      " removed user " +
      member.displayName +
      " from the chat.";
    sendMessage();
  }

  let newFriend: string = $state("");
  // Sends a friend request
  async function sendRequest(username: string) {
    // Convert username to a uid
    let userFromDatabase = await usernameToDoc(username);

    if (userFromDatabase != undefined && userData != undefined) {
      if (
        userData?.friendUIDs.includes(userFromDatabase.uid) ||
        userFromDatabase?.friendUIDs.includes(userData.uid)
      ) {
        toast("User already friended");
        return;
      } else if (userFromDatabase?.inboundRequests?.includes(userData.uid)) {
        toast("Already sent friend request");
        return;
      }

      newFriend = userFromDatabase.uid;

      await updateDoc(doc(db, "Accounts", newFriend), {
        inboundRequests: arrayUnion(userData.uid),
      });

      toast("Sent friend request");
      newFriend = "";
    } else {
      toast("User with username " + username + " not found.");
      newFriend = "";
    }
  }

  // Removes a friend
  async function removeFriend(friendUid: string) {
    if (userData != null) {
      updateDoc(doc(db, "Accounts", friendUid), {
        friendUIDs: arrayRemove(userData?.uid),
      });
      updateDoc(doc(db, "Accounts", userData?.uid), {
        friendUIDs: arrayRemove(friendUid),
      });

      userData.friendUIDs.splice(userData.friendUIDs.indexOf(friendUid), 1);
      toast("Removed friend");
    } else {
      console.error(
        "Somehow attempted to remove a friend without being logged in?",
      );
    }
  }

  // Accepts a friend request
  async function acceptRequest(friendUid: string) {
    if (userData?.uid != undefined) {
      await updateDoc(doc(db, "Accounts", userData.uid), {
        inboundRequests: arrayRemove(friendUid),
        friendUIDs: arrayUnion(friendUid),
      });
      userData.friendUIDs.filter((item) => item !== friendUid);
      await updateDoc(doc(db, "Accounts", friendUid), {
        friendUIDs: arrayUnion(userData.uid),
      });
      toast("Friended user");
    } else {
      console.error("userData is undefined");
    }
  }

  // Changes the current chat's name WIP
  async function changeChatName() {
    if (newChatName != currentChatDetails.name && newChatName.trim() != "") {
    }
  }

  // Changes the current chat's photo
  async function changeChatPhoto() {}

  // The message just sent by the user
  let formMessage: string = $state("");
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

  // ID of the message being edited
  let editingMessage = $state("");
  // What will become the new message
  let editedMessageContent = $state("");

  // Edit a message
  async function editMessage() {
    if (editedMessageContent.trim() == "") {
      console.log("Cancelled");
      editingMessage = "";
      editedMessageContent = "";
    } else {
      await updateDoc(
        doc(
          db,
          currentChatDetails.collection,
          currentChatDetails.docid,
          "messages",
          editingMessage,
        ),
        {
          message: editedMessageContent,
        },
      );

      toast("Edited message");

      for (var i = 0; i < cachedMessages.length; i += 2) {
        if (cachedMessages[i] == currentChatDetails.docid) {
          let editedIndex = cachedMessages[i + 1].findIndex(
            (obj: Message) => obj.docName == editingMessage,
          );
          if (editedIndex != -1) {
            cachedMessages[i + 1][editedIndex].message = editedMessageContent;
            messages = cachedMessages[i + 1];
            editedMessageContent = "";
            console.log(cachedMessages[i + 1][editedIndex]);
          } else {
            console.error("Couldn't find message");
          }
        }
      }

      editingMessage = "";
    }
  }

  // Deletes a message
  async function deleteMessage(message: Message) {
    await deleteDoc(
      doc(
        db,
        currentChatDetails.collection,
        currentChatDetails.docid,
        "messages",
        message.docName,
      ),
    );
    toast("deleted message");
  }

  let replyingMessage = $state("");
  let replyData: Message = $state({} as Message);

  // When a user replies to a message, this'll get the data of said message, preventing issues with replying to an
  // unloaded message
  async function getReplyData(replyDoc: string) {
    if (
      cachedMessages[
        await cachedMessages.findIndex(
          (obj: Message) => obj.docName == replyDoc,
        )
      ]
    ) {
      replyData =
        cachedMessages[
          await cachedMessages.findIndex(
            (obj: Message) => obj.docName == replyDoc,
          )
        ];

      return replyData;
    } else {
      let docData = await getDoc(
        doc(
          db,
          currentChatDetails.collection,
          currentChatDetails.docid,
          "messages",
          replyDoc,
        ),
      );
      replyData = { docName: docData.id, ...docData.data() } as Message;
      await cacheUser(replyData.uid);
      return replyData;
    }
  }

  // Replies to a message
  async function reply() {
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
          replyTo: replyingMessage,
        },
      );

      formMessage = "";
      replyingMessage = "";
      replyData = {} as Message;

      document.getElementById("inputFocus")?.focus();
      await wait(30);
      scroll.scrollToBottom();
    }

    document.getElementById("inputFocus")?.focus();
  }

  // Converts time to different units to be used for the relative counter
  function convertTime(inputTimestamp: Timestamp) {
    let seconds = currentMoment - inputTimestamp.seconds;
    let minutes = Math.round(seconds / 60);
    let hours = Math.round(minutes / 60);
    let days = Math.round(hours / 24);
    let years = Math.round(days / 365);

    return {
      seconds: seconds,
      minutes: minutes,
      hours: hours,
      days: days,
      years: years,
    };
  }

  // logs whatever data i'm looking for quickly, cause it can be annoying typing out state.snapshot for everything
  async function log(data: any) {
    console.log($state.snapshot(data));
    return;
  }
</script>

<svelte:head>
<!-- Sets the header, including the name of the chat if applicable -->
  {#if currentChatDetails.name != ""}
    <title>Cyphr - {currentChatDetails.name}</title>
  {:else}
    <title>Cyphr</title>
  {/if}
  {#if currentChatDetails.photo != ""}
    <link rel="icon" href={currentChatDetails.photo} />
  {:else}
    <!-- Default icon -->
    <link
      rel="icon"
      href={"https://lh3.googleusercontent.com/a/ACg8ocJeGEy72RSZoqN7K8gtWT3N_3A6QnFg5zmSPbmje-YfxpB7mr8=s96-c"}
    />
  {/if}

  <!-- Sets the content security policy, another layer against XSS attacks and data injection -->
  <meta http-equiv="content-security-policy" />
</svelte:head>

<!-- PC LAYOUT -->
{#if !isMobile}
  <!-- LOGGED OUT -->
  {#if user === null}
    <div
      class="flex justify-between"
      in:fade={{ duration: 400 }}
      out:fade={{ duration: 400 }}
    >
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

          <div class="flex gap-2 w-full items-center">
            {#if !passwordShow}
              <input
                id="pwd"
                type="password"
                autocomplete="off"
                placeholder="Password"
                bind:value={password}
                class="input border-2 w-full rounded-lg h-10"
              />
              <label for="pwdcheck" class="flex"
                ><EyeClosed />
                <input
                  class="hidden"
                  id="pwdcheck"
                  type="checkbox"
                  bind:checked={passwordShow}
                />
              </label>
            {:else}
              <input
                id="pwd"
                type="text"
                autocomplete="off"
                placeholder="Password"
                bind:value={password}
                class="input border-2 w-full rounded-lg h-10"
              />
              <label for="pwdcheck" class="flex"
                ><Eye />
                <input
                  class="hidden"
                  id="pwdcheck"
                  type="checkbox"
                  bind:checked={passwordShow}
                />
              </label>
            {/if}
          </div>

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
            onclick={handlePasswordLogin}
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
  {:else if user != undefined && userData != undefined}
    <!-- WHOLE PAGE DIV -->
    <div
      class="flex w-full h-dvh justify-between overflow-clip"
      in:fade={{ duration: 600 }}
      out:fade={{ duration: 200 }}
    >
      <!-- LEFT SIDEBAR -->
      <ScrollArea class="h-dvh w-100 min-w-fit max-w-100 border p-4">
        <!-- USER -->
        <div class="flex gap-2 items-center">
          <!-- MAKE THE USER A BUTTON SO THEY CAN EDIT THEIR DETAILS -->
          <Avatar.Root>
            <Avatar.Image src={userData?.pfpUrl} alt={userData?.displayName} />
            <Avatar.Fallback
              >{userData?.displayName?.substring(0, 1)}</Avatar.Fallback
            >
          </Avatar.Root>
          <p>{userData.displayName}</p>
          <p class=" text-gray-500">(@{userData.username})</p>
        </div>
        <p class="text-nowrap">UID: {user?.uid}</p>
        <p>Email: {user?.email}</p>
        <p>Name: {user?.displayName}</p>
        <p>Display name from database: {userData.displayName}</p>

        <a
          href="https://docs.google.com/document/d/1fJp3re2jED10hLjWeNrDfqcg6xri5gdGd9oqQR-gL5w/edit?usp=sharing"
          class="text-blue-500 underline">Roadmap doc</a
        >

        <Separator class="mt-5 mb-5" />
        <Button class="w-full h-10" onclick={openHome}><House />Home</Button>
        <Separator class="mt-5 mb-5" />
        <Button class="w-full h-10" onclick={openFriends}
          ><Users />Friends</Button
        >
        <Separator class="mt-5 mb-5" />
        <p class="text-2xl">GROUP CHATS</p>
        {#each gcList as chat}
          <div>
            <!-- If the chat is currently selected, change color -->
            {#if currentChatDetails.docid == chat.docId}
              <Button
                class="flex p-2 min-h-12 h-auto w-full bg-ring"
                variant="default"
                onclick={async () => await openChat(chat)}
              >
                <div class="flex place-items-start items-center w-full gap-3">
                  <Avatar.Root>
                    <Avatar.Image src={chat?.photoURL} alt={chat?.chatName} />
                    <Avatar.Fallback
                      >{chat?.chatName?.substring(0, 1)}</Avatar.Fallback
                    >
                  </Avatar.Root>
                  <p
                    class="text-left text-wrap wrap-anywhere min-w-20 max-w-60 h-fit text-sidebar-accent-foreground"
                  >
                    {chat.chatName}
                  </p>
                </div>
              </Button>
            {:else}
              <Button
                class="flex p-2 min-h-12 h-auto w-full bg-input"
                variant="outline"
                onclick={() => openChat(chat)}
              >
                <div class="flex place-items-start items-center w-full gap-3">
                  <Avatar.Root>
                    <Avatar.Image src={chat?.photoURL} alt={chat?.chatName} />
                    <Avatar.Fallback
                      >{chat?.chatName?.substring(0, 1)}</Avatar.Fallback
                    >
                  </Avatar.Root>
                  <p
                    class="text-left wrap-anywhere min-w-20 max-w-60 h-fit text-wrap text-sidebar-accent-foreground"
                  >
                    {chat.chatName}
                  </p>
                </div>
              </Button>
            {/if}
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
      </ScrollArea>
      <!-- CENTER PAGE -->
      {#if centerPageMode == "chat"}
        <div class="flex flex-col min-h-lvh border w-full">
          <!-- Top bar -->
          <div
            class="flex items-center w-full min-h-15 h-auto p-2 border gap-4"
          >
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
          <!-- Center/message content -->
          <div
            class="flex flex-col p-4 h-full overflow-y-auto scroll-smooth"
            bind:this={el}
          >
            {#each messages as message, i}
              <!-- Adds a space if the previous message is either over 5 minutes ago, or by a different person -->
              {#if messages[i]?.uid != messages[i - 1]?.uid || messages[i].timeStamp.seconds - messages[i - 1].timeStamp.seconds > 300}
                <div class="w-full min-h-15"></div>
              {/if}
              <!-- Make sure to make it glow a light blue if it either is replying to the current user or mentions them -->
              <!-- Messages sent by user -->
              {#if message.uid == user.uid}
                <!-- Sets it to the right side if it was sent by the user -->
                <!-- Reply Box -->
                {#if message.replyTo}
                  <div class="w-full min-h-5"></div>
                  <div
                    class={{
                      "flex outline w-100 min-h-fit rounded-sm items-center gap-4 h-fit p-2 self-end scale-95 bg-input": true,
                      "bg-ring ": message.replyData?.uid == userData.uid,
                    }}
                  >
                    <Reply />
                    <Avatar.Root>
                      <Avatar.Image
                        src={cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.pfpUrl}
                      />
                      <Avatar.Fallback
                        >{cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.displayName.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                    <div class="flex flex-col w-full">
                      <p
                        class={{
                          "wrap-anywhere text-primary": true,
                          "text-white": message.replyData?.uid == userData.uid,
                        }}
                      >
                        {cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.displayName} (@{cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.username}):
                      </p>
                      <p
                        class={{
                          "wrap-anywhere w-full text-primary": true,
                          "text-white": message.replyData?.uid == userData.uid,
                        }}
                      >
                        {message?.replyData?.message}
                      </p>
                    </div>
                  </div>
                {/if}
                <div class="flex justify-end w-full">
                  <!-- Container for the entire message box -->

                  <div
                    class="flex flex-col outline w-100 rounded-2xl p-2 items-end gap-1"
                    in:fade|global={{ delay: i * 20, duration: 600 }}
                    // out:slide|global={{ delay: 0, duration: 10 }}
                    // out:fade|global={{ delay: i * 10, duration: 400 }}
                  >
                    <!-- Container for the top bar (timestamp, username, pfp, etc) -->
                    <div
                      class="flex gap-2 items-center self-end justify-between w-full"
                    >
                      <!-- Seconds -->
                      {#if convertTime(message?.timeStamp).seconds < 60}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).seconds}s ago)
                        </p>
                        <!-- Minutes -->
                      {:else if convertTime(message?.timeStamp).minutes < 60}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).minutes}m ago)
                        </p>
                        <!-- Hours -->
                      {:else if convertTime(message?.timeStamp).hours < 24}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).hours}h ago)
                        </p>
                        <!-- Days -->
                      {:else}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).days}d ago)
                        </p>
                      {/if}

                      <div class="flex gap-2 items-center">
                        <!-- Username card -->
                        <HoverCard.Root>
                          <p class="text-sm">
                            {cachedUsers[
                              cachedUsers.findIndex(
                                (obj: databaseUser) => obj.uid === message?.uid,
                              )
                            ].displayName}
                          </p>
                          <HoverCard.Trigger
                            ><p
                              class="min-w-fit text-nowrap p-1 bg-accent rounded-sm text-center text-sm text-gray-500"
                            >
                              @ Username
                            </p></HoverCard.Trigger
                          >
                          <HoverCard.Content class="flex justify-center w-fit">
                            <p class=" text-sm" transition:fade|global>
                              @{cachedUsers[
                                cachedUsers.findIndex(
                                  (obj: databaseUser) =>
                                    obj.uid === message?.uid,
                                )
                              ].username}
                            </p>
                          </HoverCard.Content>
                        </HoverCard.Root>
                        <!-- PFP -->
                        <Avatar.Root class="scale-75">
                          <Avatar.Image
                            src={userData.pfpUrl}
                            alt={userData.displayName}
                          />
                          <Avatar.Fallback
                            >{userData.displayName?.substring(
                              0,
                              1,
                            )}</Avatar.Fallback
                          >
                        </Avatar.Root>
                      </div>
                    </div>

                    <div class="flex w-full justify-between gap-2">
                      <!-- Actual message -->
                      {#if editingMessage != message.docName}
                        <p
                          class="self-start font-bold text-left wrap-break-word max-w-[90%]"
                          style="font-size: {defaultFontSize}"
                        >
                          {message.message}
                        </p>
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger
                            ><Button><EllipsisVertical /></Button
                            ></DropdownMenu.Trigger
                          >
                          <DropdownMenu.Content>
                            <DropdownMenu.Group>
                              <DropdownMenu.Label
                                >Message Settings</DropdownMenu.Label
                              >
                              <DropdownMenu.Separator />
                              <DropdownMenu.Item
                                onclick={() =>
                                  (editingMessage = message.docName)}
                                >Edit message</DropdownMenu.Item
                              >
                              <DropdownMenu.Item
                                onclick={() => {
                                  replyingMessage = message.docName;
                                  getReplyData(replyingMessage);
                                }}>Reply</DropdownMenu.Item
                              >
                              <DropdownMenu.Item>Pin</DropdownMenu.Item>
                              <DropdownMenu.Item
                                onclick={() => deleteMessage(message)}
                                >Delete</DropdownMenu.Item
                              >
                            </DropdownMenu.Group>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
                      {:else}
                        <form onsubmit={editMessage} class="max-w-full">
                          <Textarea
                            class="self-start font-bold text-left h-max-fit max-w-[90%]"
                            style="font-size: {defaultFontSize}"
                            placeholder={message?.message}
                            bind:value={editedMessageContent}
                            onkeydown={(e) => {
                              if (e.keyCode == 13 && !e.shiftKey) {
                                e.preventDefault();
                              }
                            }}
                          />
                          <Button type="submit"><Check /></Button>
                          <Button onclick={() => (editingMessage = "")}
                            ><X /></Button
                          >
                        </form>
                      {/if}
                    </div>
                  </div>
                </div>
                <!-- Messages not sent by user -->
              {:else}
                {#if message.replyTo}
                  <div class="w-full min-h-5"></div>

                  <div
                    class="flex outline w-100 min-h-fit rounded-sm items-center gap-4 h-fit p-2 self-start scale-95 opacity-85"
                  >
                    <Reply />
                    <Avatar.Root>
                      <Avatar.Image
                        src={cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.pfpUrl}
                      />
                      <Avatar.Fallback
                        >{cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.displayName.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                    <div class="flex flex-col w-full">
                      <p class="text-gray-500 wrap-anywhere">
                        {cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.displayName} (@{cachedUsers[
                          cachedUsers.findIndex(
                            (obj: databaseUser) =>
                              obj.uid == message?.replyData?.uid,
                          )
                        ]?.username}):
                      </p>
                      <p class="wrap-anywhere w-full text-gray-500">
                        {message?.replyData?.message}
                      </p>
                    </div>
                  </div>
                {/if}
                <!-- Sets it to the left side if it was not sent by the user -->
                <div class="flex justify-start w-full">
                  <!-- Container for the entire message box -->
                  <div
                    class="flex flex-col outline w-100 rounded-2xl p-2 items-start gap-1"
                    in:fade|global={{ delay: i * 20, duration: 600 }}
                    // out:fade|global={{ delay: 0, duration: 10 }}
                  >
                    <!-- Container for the top bar (timestamp, username, pfp, etc) -->
                    <div
                      class="flex gap-2 items-center self-start justify-between w-full"
                    >
                      <div class="flex gap-2 items-center">
                        <Avatar.Root class="scale-75">
                          <Avatar.Image
                            src={cachedUsers[
                              cachedUsers.findIndex(
                                (obj: databaseUser) => obj.uid === message?.uid,
                              )
                            ].pfpUrl}
                            alt={cachedUsers[
                              cachedUsers.findIndex(
                                (obj: databaseUser) => obj.uid === message?.uid,
                              )
                            ].displayName}
                          />
                          <Avatar.Fallback
                            >{cachedUsers[
                              cachedUsers.findIndex(
                                (obj: databaseUser) => obj.uid === message?.uid,
                              )
                            ].displayName?.substring(0, 1)}</Avatar.Fallback
                          >
                        </Avatar.Root>
                        <HoverCard.Root>
                          <p class="text-sm">
                            {cachedUsers[
                              cachedUsers.findIndex(
                                (obj: databaseUser) => obj.uid === message?.uid,
                              )
                            ].displayName}
                          </p>
                          <HoverCard.Trigger
                            ><p
                              class="min-w-fit text-nowrap p-1 bg-accent rounded-sm text-center text-sm text-gray-500"
                            >
                              @ Username
                            </p></HoverCard.Trigger
                          >
                          <HoverCard.Content class="flex justify-center w-fit">
                            <p class=" text-sm" transition:fade|global>
                              @{cachedUsers[
                                cachedUsers.findIndex(
                                  (obj: databaseUser) =>
                                    obj.uid === message?.uid,
                                )
                              ].username}
                            </p>
                          </HoverCard.Content>
                        </HoverCard.Root>
                      </div>

                      <!-- Seconds -->
                      {#if convertTime(message?.timeStamp).seconds < 60}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).seconds}s ago)
                        </p>
                        <!-- Minutes -->
                      {:else if convertTime(message?.timeStamp).minutes < 60}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).minutes}m ago)
                        </p>
                        <!-- Hours -->
                      {:else if convertTime(message?.timeStamp).hours < 24}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).hours}h ago)
                        </p>
                        <!-- Days -->
                      {:else}
                        <p class="text-gray-500 text-xs">
                          {timestampToDate(message?.timeStamp)} ( {convertTime(
                            message?.timeStamp,
                          ).days}d ago)
                        </p>
                      {/if}
                    </div>
                    <div class="flex w-full justify-between gap-2 pr-2">
                      <!-- Actual message -->
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger
                          ><Button><EllipsisVertical /></Button
                          ></DropdownMenu.Trigger
                        >
                        <DropdownMenu.Content>
                          <DropdownMenu.Group>
                            <DropdownMenu.Label
                              >Message Settings</DropdownMenu.Label
                            >
                            <DropdownMenu.Separator />
                            <DropdownMenu.Item
                              onclick={() => {
                                replyingMessage = message.docName;
                                getReplyData(replyingMessage);
                              }}>Reply</DropdownMenu.Item
                            >
                            <DropdownMenu.Item>Pin</DropdownMenu.Item>
                          </DropdownMenu.Group>
                        </DropdownMenu.Content>
                      </DropdownMenu.Root>

                      <p
                        class="self-end font-bold text-right wrap-break-word max-w-[90%]"
                        style="font-size: {defaultFontSize}"
                      >
                        {message?.message}
                      </p>
                    </div>
                  </div>
                </div>
              {/if}
            {/each}
          </div>
          <!-- Bottom bar -->
          <div class="justify-self-end w-full border h-35">
            {#if replyingMessage.trim() == ""}
              <form
                onsubmit={sendMessage}
                class="flex w-full h-full items-center"
              >
                <Button
                  class="h-15 w-15 text-2xl"
                  onclick={() => scroll.scrollToBottom()}>↓</Button
                >
                <Input
                  id="inputFocus"
                  type="message"
                  placeholder="Message"
                  class="max-w-full h-15"
                  bind:value={formMessage}
                  autocomplete="off"
                />
                <Button type="submit" class="h-15 w-15">Send</Button>
              </form>
            {:else}
              <form class="flex flex-col w-full" onsubmit={reply}>
                <div
                  class="flex outline w-full h-15 rounded-sm items-center gap-4"
                >
                  Replying to:
                  <Avatar.Root>
                    <Avatar.Image
                      src={cachedUsers[
                        cachedUsers.findIndex(
                          (obj: databaseUser) => obj.uid == replyData?.uid,
                        )
                      ]?.pfpUrl}
                    />
                    <Avatar.Fallback
                      >{cachedUsers[
                        cachedUsers.findIndex(
                          (obj: databaseUser) => obj.uid == replyData?.uid,
                        )
                      ]?.displayName.substring(0, 1)}</Avatar.Fallback
                    >
                  </Avatar.Root>
                  {cachedUsers[
                    cachedUsers.findIndex(
                      (obj: databaseUser) => obj.uid == replyData?.uid,
                    )
                  ]?.displayName} (@{cachedUsers[
                    cachedUsers.findIndex(
                      (obj: databaseUser) => obj.uid == replyData?.uid,
                    )
                  ]?.username}):

                  {replyData?.message}
                  <Button onclick={() => (replyingMessage = "")}>X</Button>
                </div>
                <div class="flex flex-row w-full">
                  <Button
                    class="h-15 w-15 text-2xl"
                    onclick={() => scroll.scrollToBottom()}>↓</Button
                  >
                  <Input
                    id="inputFocus"
                    type="message"
                    placeholder="Message"
                    class="max-w-full h-15"
                    bind:value={formMessage}
                    autocomplete="off"
                  />
                  <Button onclick={reply} class="h-15 w-15">Reply</Button>
                </div>
              </form>
            {/if}
          </div>
        </div>
      {:else if centerPageMode == "friends"}
        <!-- FRIENDS PAGE (REQUESTS, DMS, CURRENT FRIENDS) -->

        <div class="flex flex-col w-full border">
          <!-- TOP BAR -->
          <div class="w-full flex h-20 border align-middle justify-center">
            <p class="text-center text-4xl h-fit self-center">Friends</p>
          </div>
          <!-- CENTER CONTENT -->
          <ScrollArea class="flex flex-col w-full h-full">
            <div class="flex flex-wrap m-20 gap-8 h-fit">
              <Dialog.Root>
                <Dialog.Trigger>
                  <Button class="w-20 h-20 text-2xl">+</Button>
                </Dialog.Trigger>
                <Dialog.Content>
                  <div>
                    <form action="" onsubmit={() => sendRequest(newFriend)}>
                      <div class="flex justify-between w-full mt-5 gap-4">
                        <Input bind:value={newFriend} placeholder="Username" />
                        <Dialog.Close>
                          <Button type="submit">Send friend request</Button>
                        </Dialog.Close>
                      </div>
                    </form>
                  </div>
                </Dialog.Content>
              </Dialog.Root>

              <!-- Current friends -->
              {#each cachedUsers as cUser}
                {#if cUser.friendUIDs.indexOf(user.uid) != -1}
                  <div
                    class="min-w-50 w-fit h-20 flex text-2xl rounded-sm border items-center gap-4 p-2"
                  >
                    <Avatar.Root class="ml-4">
                      <Avatar.Image
                        src={cUser.pfpUrl}
                        alt={cUser.displayName}
                      />
                      <Avatar.Fallback
                        >{cUser.displayName.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                    <div>
                      <p>{cUser.displayName}</p>
                      <p class="text-sm text-gray-500">@{cUser.username}</p>
                    </div>

                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger
                        ><Button><EllipsisVertical /></Button
                        ></DropdownMenu.Trigger
                      >
                      <DropdownMenu.Content>
                        <DropdownMenu.Group>
                          <DropdownMenu.Label>Settings</DropdownMenu.Label>
                          <DropdownMenu.Separator />
                          <DropdownMenu.Item
                            ><Button onclick={() => removeFriend(cUser.uid)}
                              >Remove friend</Button
                            ></DropdownMenu.Item
                          >
                          <DropdownMenu.Item></DropdownMenu.Item>
                          <DropdownMenu.Item></DropdownMenu.Item>
                        </DropdownMenu.Group>
                      </DropdownMenu.Content>
                    </DropdownMenu.Root>
                  </div>
                {:else if userData.inboundRequests.indexOf(cUser.uid) != -1}
                  <div
                    class="min-w-50 w-fit h-20 flex text-2xl rounded-sm border items-center gap-4 p-2"
                  >
                    <Avatar.Root class="ml-4">
                      <Avatar.Image
                        src={cUser.pfpUrl}
                        alt={cUser.displayName}
                      />
                      <Avatar.Fallback
                        >{cUser.displayName.substring(0, 1)}</Avatar.Fallback
                      >
                    </Avatar.Root>
                    <div>
                      <p>{cUser.displayName}</p>
                      <p class="text-sm text-gray-500">@{cUser.username}</p>
                    </div>
                    <Button onclick={() => acceptRequest(cUser.uid)}>+</Button>
                  </div>
                {/if}
              {/each}
            </div>
          </ScrollArea>
        </div>
      {:else if centerPageMode == "home"}
        <!-- HOME PAGE (WELCOME, TIPS, FRIENDS, CHATS) -->
      {/if}

      <!-- RIGHT SIDEBAR -->
      <div class="flex-col h-full max-w-100 border p-4 gap-20">
        <!-- Top bar -->
        <div class="flex justify-end align-middle gap-2">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger
              ><Button>Settings</Button></DropdownMenu.Trigger
            >
            <DropdownMenu.Content>
              <DropdownMenu.Group>
                <DropdownMenu.Label>Settings</DropdownMenu.Label>
                <DropdownMenu.Separator />
                <Dialog.Root>
                  <Dialog.Trigger>
                    <Button>Account</Button>
                  </Dialog.Trigger>

                  <Dialog.Content>
                    <p>Account settings</p>
                    <form>
                      <Input
                        onchange={changeDisplay}
                        bind:value={newDisplay}
                        placeholder={userData.displayName}
                      ></Input>
                      <Input
                        onchange={changeUsername}
                        bind:value={newUser}
                        placeholder={userData.username}
                      ></Input>
                      <div class="flex gap-2">
                        {#if newPfp.trim() == ""}
                          <Avatar.Root>
                            <Avatar.Image
                              src={userData.pfpUrl}
                              alt={userData.displayName}
                            />
                            <Avatar.Fallback
                              >{userData.displayName.substring(
                                0,
                                1,
                              )}</Avatar.Fallback
                            >
                          </Avatar.Root>
                        {:else}
                          <Avatar.Root>
                            <Avatar.Image
                              src={newPfp}
                              alt={userData.displayName}
                            />
                            <Avatar.Fallback
                              >{userData.displayName.substring(
                                0,
                                1,
                              )}</Avatar.Fallback
                            >
                          </Avatar.Root>
                        {/if}
                        <Input
                          onchange={changePfp}
                          bind:value={newPfp}
                          placeholder={userData.pfpUrl}
                        ></Input>
                        <Dialog.Close class="flex gap-2">
                          <Button
                            onclick={() => {
                              changePfp();
                              changeDisplay();
                              changeUsername();
                            }}>Save</Button
                          >
                          <Button
                            onclick={() => {
                              newPfp = "";
                              newUser = "";
                              newDisplay = "";
                            }}>Cancel</Button
                          >
                        </Dialog.Close>
                      </div>
                    </form>
                  </Dialog.Content>
                </Dialog.Root>

                <!-- <DropdownMenu.Item>Set picture</DropdownMenu.Item>
                <DropdownMenu.Item>Change name</DropdownMenu.Item> -->
              </DropdownMenu.Group>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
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
        <Separator class="my-5" />
        {#if centerPageMode == "chat"}
          {#if userData?.uid === currentChatDetails.owner}
            <!-- CENTER SIDEBAR CONTENT (USERS IN THE CURRENT CHAT, CHAT SETTINGS) -->
            <!-- SETTINGS -->
            <!-- DIALOG FOR PEOPLE -->
            <!-- (RECOMMEND FRIENDS, THEN ABLE TO USE USERNAMES) -->
            <Dialog.Root>
              <Dialog.Trigger>
                <Button>+ People</Button>
              </Dialog.Trigger>
              <Dialog.Content>
                <div class="mt-5 flex flex-col gap-4">
                  {#each usersInChat as user}
                    {#each cachedUsers as savedUser}
                      {#if savedUser.uid == user}
                        <div
                          class="flex justify-between border rounded-sm items-center p-5 wrap-break-word h-fit w-full"
                        >
                          <p class="text-2xl">{savedUser.displayName}</p>
                          <p class="w-80 text-center text-gray-500">
                            @{savedUser.username}
                          </p>
                          <Button
                            variant="destructive"
                            class="h-10 w-10"
                            onclick={() => removeMember(savedUser)}>X</Button
                          >
                        </div>
                      {/if}
                    {/each}
                  {/each}
                  <Dialog.Root>
                    <Dialog.Trigger>
                      <Button class="w-full">+</Button>
                    </Dialog.Trigger>
                    <Dialog.Content>
                      <form action="" onsubmit={() => addMember(newMember)}>
                        <div class="flex justify-between w-full mt-5 gap-4">
                          <Input
                            bind:value={newMember}
                            placeholder="Username"
                          />
                          <Dialog.Close>
                            <Button type="submit">Add</Button>
                          </Dialog.Close>
                        </div>
                      </form>
                    </Dialog.Content>
                  </Dialog.Root>
                </div>
              </Dialog.Content>
            </Dialog.Root>

            <!-- CONFIRMATION DIALOG -->
            <!-- (Type the chat name to confirm) -->
            <Dialog.Root>
              <Dialog.Trigger>
                <Button>Delete chat</Button>
              </Dialog.Trigger>
              <Dialog.Content>
                <p>Are you sure you want to do this?</p>
                <p>This chat gets deleted forever, no takebacks</p>
                <p>Type the chats name to confirm</p>
                <Input
                  bind:value={deleteChatNameConfirm}
                  placeholder={currentChatDetails.name}
                ></Input>
                <div class="w-full flex justify-between">
                  <Dialog.Close>
                    <Button onclick={() => deleteChat(messagesRef)}>
                      Confirm
                    </Button>
                  </Dialog.Close>
                  <Dialog.Close>
                    <Button onclick={() => (deleteChatNameConfirm = "")}>
                      Cancel
                    </Button>
                  </Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Root>

            <DropdownMenu.Root>
              <DropdownMenu.Trigger
                ><Button>Chat Settings</Button></DropdownMenu.Trigger
              >
              <DropdownMenu.Content>
                <DropdownMenu.Group>
                  <DropdownMenu.Label>Settings</DropdownMenu.Label>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item>Change owner</DropdownMenu.Item>
                  <DropdownMenu.Item>Set picture</DropdownMenu.Item>
                  <DropdownMenu.Item>Change name</DropdownMenu.Item>
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          {/if}

          <!-- USERS -->
          <ScrollArea
            type="scroll"
            orientation="vertical"
            class="border rounded-md max-h-[80%] w-full overflow-y-scroll"
          >
            <div class="flex flex-col p-4 gap-2 h-full">
              <div>Users in chat</div>
              <Separator />
              {#each usersInChat as user}
                {#each cachedUsers as savedUser}
                  {#if savedUser.uid == user}
                    <div
                      class="flex flex-row w-full border p-2 rounded-sm min-h-15 h-fit items-center gap-2"
                    >
                      <Avatar.Root>
                        <Avatar.Image
                          src={savedUser.pfpUrl}
                          alt={savedUser.displayName}
                        />
                        <Avatar.Fallback
                          >{savedUser.displayName.substring(
                            0,
                            1,
                          )}</Avatar.Fallback
                        >
                      </Avatar.Root>
                      <p>{savedUser.displayName}</p>
                      <p class="text-gray-500 wrap-anywhere w-full min-w-45">
                        @{savedUser.username}
                      </p>
                      {#if currentChatDetails.owner == savedUser.uid}
                        <Crown />
                      {/if}
                    </div>
                  {/if}
                {/each}
              {/each}
            </div>
          </ScrollArea>
        {/if}
      </div>
    </div>
  {/if}

  <!-- MOBILE LAYOUT -->
{:else}
<!-- no mobile layout -->
  <p class="text-2xl">I can tell you're on mobile...</p>
  <Button class="w-60 h-20 text-2xl" onclick={() => (isMobile = false)}
    >Go to pc layout lmao</Button
  >
{/if}
