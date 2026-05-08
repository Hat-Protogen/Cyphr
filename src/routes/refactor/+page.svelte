<script lang="ts">
    import { auth } from "$lib/firebase";
    import { onAuthStateChanged, signOut, type Unsubscribe } from "firebase/auth";
    import { CollectionReference, Timestamp } from "firebase/firestore";
    import { onDestroy, onMount } from "svelte";

    type userFromDatabase = {
        displayName: string;
        friendUIDs: Array<string>;
        inboundRequests: Array<string>;
        pfpUrl: string;
        username: string;
        uid: string;
    };

    type Chat = {
        allowedUIDs: Array<string>;
        chatName: string;
        docId: any;
        photoURL: string;
        owner: string;
        collection: string;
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

    onMount(() => {

    });

    onDestroy(() => {

    })

    //#region Login
    let loginMode: "login" | "register" = $state("login");

    onAuthStateChanged(auth, (user) => {

    });

    async function handleGoogleLogin(){

    }

    async function handlePasswordLogin(){

    }

    async function handleLogout() {
        await signOut(auth);
    }

    async function getUserData(){

    }

    class editUserData {
        public displayNameInput = $state();
        public static changeDisplayName(){
            
        }

        public usernameInput = $state();
        public static changeUsername(){
            
        }

        public pfpInput = $state();
        public static changePfp(){
            
        }
    }
    //#endregion

    async function fetchUserData(uid: string){

    }

    let snapshotUnsubs: Unsubscribe[] = $state([]);
    async function openCollectionSnapshot(collectionRef: CollectionReference){

    }
</script>

