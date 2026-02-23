<script lang="ts">
  // Svelte components
  import * as Dialog from "$lib/components/ui/dialog";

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

  // Firebase user that's logged in
  import { user } from "$lib/stores/user";

  let open = false;
  let mode: "login" | "register" = "login";

  let email = "";
  let password = "";

  async function handleSubmit() {
    if (mode === "login") {
      await signInWithEmailAndPassword(auth, email, password);
    } else {
      await createUserWithEmailAndPassword(auth, email, password);
    }

    open = false;
  }

  async function handleGoogleSignIn() {
    await signInWithPopup(auth, googleProvider);
    open = false;
  }

  // Logs the user out
  async function handleLogout() {
    await signOut(auth);
  }

  // Links a password and an email, so you can sign in with google, then with password
  async function linkPassword(email: string, password: string) {
    const user = auth.currentUser;

    if (!user) return;

    const credential = EmailAuthProvider.credential(email, password);

    try {
      await linkWithCredential(user, credential);
      console.log("Password linked successfully.");
    } catch (error) {
      console.error("Linking failed:", error);
    }
  }
</script>

{#if $user}
  <p>UID: {$user.uid}</p>
  <p>Email: {$user.email}</p>
  <p>Name: {$user.displayName}</p>
{/if}

<Dialog.Root bind:open>
  <Dialog.Trigger>
    <button class="btn">Sign In</button>
    <button on:click={handleLogout}> Log Out </button>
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

      <button on:click={handleSubmit} class="btn w-full">
        {mode === "login" ? "Sign In" : "Create Account"}
      </button>

      <button
        class="text-sm text-muted-foreground underline"
        on:click={() => (mode = mode === "login" ? "register" : "login")}
      >
        {mode === "login"
          ? "Need an account? Create one"
          : "Already have an account? Sign in"}
      </button>
      <button
        on:click={handleGoogleSignIn}
        class="border rounded-md py-2 hover:bg-muted transition"
      >
        Continue with Google
      </button>
    </div>
  </Dialog.Content>
</Dialog.Root>
