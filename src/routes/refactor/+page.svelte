<script lang="ts">
  import { auth } from "$lib/firebase";
  import { onAuthStateChanged, signOut, type Unsubscribe } from "firebase/auth";
  import {
    collection, doc, getDocs, getDoc,
    addDoc, deleteDoc, updateDoc, setDoc,
    onSnapshot, query, orderBy, limit,
    arrayUnion, arrayRemove, CollectionReference, Timestamp,
    type DocumentReference,
    type DocumentData
  } from "firebase/firestore";
  import { onDestroy, onMount } from "svelte";

  type userDoc = {
    displayName: string;
    friendUIDs: Array<string>;
    inboundRequests: Array<string>;
    pfpUrl: string;
    username: string;
    uid: string;
    status: "Online" | "Offline";
  };

  type Chat = {
    name: "",
    pfp: "",
    owner: "",
    users: [],
    messages: [],
    chatId: "",
    collection: "DMs" | "Group Chats" | "",
  };

  type Message = {
    uid: string;
    message: string;
    timeStamp: Timestamp;
    docName: string;
    replyTo: string;
    replyData: Message;
    chatId: string;
  };

  let layoutType: "PC" | "MOBILE" = $state("PC");

  let currentMoment: number = $state(Timestamp.now().seconds);

  onMount(async () => {
    // Check for mobile layout
    if (window.matchMedia("(any-hover:none)").matches) {
      layoutType = "MOBILE";
    } else {
      layoutType = "PC";
    }

    // Update the current time
    while (true) {
      await wait(1000);
      currentMoment = Timestamp.now().seconds;
    }
  });

  onDestroy(() => {
    // Set user as offline
    // Kill all listeners
  });

  function toRelativeTime(timestamp: Timestamp){
    let seconds = currentMoment - timestamp.seconds;
    let minutes = Math.round(seconds / 60);
    let hours = Math.round(minutes / 60);
    let days = Math.round(hours / 24);
    let years = Math.round(days / 365);

    let times = {
      seconds: seconds,
      minutes: minutes,
      hours: hours,
      days: days,
      years: years,
    };

    if(times.seconds < 60){
      return times.seconds + "s ago";

    } else if(times.minutes < 60){
      return times.minutes + "m ago";

    } else if(times.hours < 24){
      return times.hours + "h ago";

    } else if(times.days < 365){
      return times.days + "d ago";
      
    } else {
      return times.years + "y ago";
    }
  }

  //#region Login
  let loginMode: "login" | "register" = $state("login");

  onAuthStateChanged(auth, (user) => {
    // Listener for all the user's data
    // Open listeners for all of the user's chats
    // Open listeners
    // Set user as online
  });

  async function handleGoogleLogin() {}

  async function handlePasswordLogin() {}

  async function handleLogout() {
    await signOut(auth);
  }

  // Contains all user data and ways to edit/access it
  class userData {
    public databaseUserData: userDoc = $state() as userDoc;
    public chats = $state([]);

    public async create(userDocRef: DocumentReference<unknown, DocumentData>){
      let docData = getDoc(userDocRef);
      // Opens a listener for the user's data
    }

    public displayNameInput = $state("");
    public changeDisplayName() {

    }

    public usernameInput = $state("");
    public changeUsername() {

    }

    public pfpInput = $state("");
    public changePfp() {

    }

    // Sends a friend request
    public requestInput = $state("");
    public sendRequest(){

    }

    // Accepts a friend request
    public acceptRequest(requestUid: string){

    }

    public getChats(collection: "DMs" | "Group Chats"){
      // Query all the chats with the user in them, make objects for each one
        let chatObj = new chat().chat("", collection);
        this.chats.push();
      
    }
  }

  // Contains all data of other users and ways to access/slightly edit them
  class otherUserData {
    private userList: string[] = $state([]);
    private userDataList: userDoc[] = $state([]);

    public async create(uidList: string[]){
      // Opens a listener for the account collection, but query pays attention to people in the userList
    }

    // Adds a user to the user list
    public async addUser(userUid: string){

    }
  }
  //#endregion

  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  let currentlyOpenChatId: string = $state("");
  let universalChatCache: Chat[] = $state([]);
  
  class chat {
    // Format, [objects of each chats data...]
    //           -> fields of chat details, field that's an array of messages
    private chatData: Chat = $state({
      name: "",
      pfp: "",
      owner: "",
      users: [],
      messages: [],
      chatId: "",
      collection: "",
    });

    public async chat(chatId: string, collection: "DMs" | "Group Chats"){
      // Get an initial chunk of data about the chat
    }

    public async openChat(){
      // Opens listener for this chat
      // Sets the current messages to the ones in the chosen chat
    }

    public async loadMore(){
      // Adds more messages to the current messages and the "cache"
    }

    public async getChatData(){
      return this.chatData;
    }

    public async addUser(){

    }

    public async removeUser(){

    }

    public nameInput = $state();
    public async changeName(){

    }

    public ownerInput = $state();
    public async changeOwner(){

    }

    public photoInput = $state();
    public async changePhoto(){

    }
  }

  // Fetches the data about a provided user ID
  async function fetchUserData(uid: string) {

  }

  let snapshotUnsubs: Unsubscribe[] = $state([]);
  // Closes all open listeners
  async function closeAllListeners(snapshotUnsubs: Unsubscribe[]){

  }

  // Opens a snapshot for the chosen collection
  // async function openCollectionSnapshot(collectionRef: CollectionReference) {}

  // Removes a specific object from an array if the chosen value in the field matches
  function removeElement(objectArray: Object[], field: string, value: any
  ){
    for(var i = 0; i < objectArray.length; i++){

    }
  }

  // Gets the data of a specific object if a chosen field value matches the desired value
  function accessElement(objectArray: {[key: string]: any,}[], field: string, value: any
  ){
    for(var i = 0; i < objectArray.length; i++){
      if(objectArray[i][field] == value){
        return objectArray[i]
      }
    }
  }

  // Removes dupes from an array of objects, using the chosen field
  function removeDupes(array: Object[], field: string){

  }
</script>

<p class="text-4xl">Refactor isn't done yet</p>
<a href="../" class="underline text-blue-400">Go to normal site</a>

<!-- PC -->

<!-- MOBILE -->