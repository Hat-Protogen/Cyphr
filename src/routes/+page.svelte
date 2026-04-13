<script lang="ts">
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import { Button } from "$lib/components/ui/button/index.js";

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

  import {
    collection,
    getDocs,
    getDoc,
    addDoc,
    deleteDoc,
    doc,
    updateDoc,
  } from "firebase/firestore";

  import { onMount } from "svelte";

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
    chatName: String;
    docId: String;
  };

  let gcList = $state([]);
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
    } else {
      console.log("User is null");
    }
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
    <div class="flex flex-col mt-50 m-20 items-center">
      <h1 class="text-5xl mb-5">
        {mode === "login" ? "Login" : "Create An Account"}
      </h1>
      <div class="flex flex-col w-110 border rounded-lg p-2">
        <input
          type="email"
          placeholder="Email"
          bind:value={email}
          class="input border-2 w-full rounded-lg"
        />

        <input
          type="password"
          placeholder="Password"
          bind:value={password}
          class="input border-2 w-full rounded-lg"
        />

        <Button variant="outline" onclick={handleSubmit} class="btn w-full">
          {mode === "login" ? "Sign In" : "Create Account"}
        </Button>

        <div class="flex w-full justify-between">
          <Button
            variant="outline"
            class="text-sm text-muted-foreground underline"
            onclick={() => (mode = mode === "login" ? "register" : "login")}
          >
            {mode === "login"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </Button>
          <Button
            variant="outline"
            onclick={handleGoogleSignIn}
            class="border rounded-md py-2 hover:bg-muted transition"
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
    <div class="h-dvh w-75 border">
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
      <p>{user?.photoURL}</p>

      <Avatar.Root>
        <Avatar.Image
          src="https://lh3.googleusercontent.com/a/ACg8ocKf8TDRCR75GUMMfhWDRI1hWtx63MnHLl3uDonynsC7GAuzAjIj=s96-c"
          alt={user.displayName}
        />
        <Avatar.Fallback>{user.displayName?.substring(0, 1)}</Avatar.Fallback>
      </Avatar.Root>

      <Avatar.Root>
        <Avatar.Image
          src="https://i0.wp.com/picjumbo.com/wp-content/uploads/beautiful-nature-mountain-scenery-with-flowers-free-photo.jpg?w=2210&quality=70"
          alt={user.displayName}
        />
        <Avatar.Fallback>{user.displayName?.substring(0, 1)}</Avatar.Fallback>
      </Avatar.Root>
    </div>
    <!-- CENTER PAGE -->
    <div class="h-full border w-full"></div>
    <!-- RIGHT SIDEBAR -->
    <div class="h-full min-w-75 border">
      <Button onclick={handleLogout} variant="outline">Log Out</Button>
    </div>
  </div>
{/if}
