<script lang="ts">
  import "./layout.css";
  import favicon from "$lib/assets/favicon.svg";

  import { onMount } from "svelte";
  import { onAuthStateChanged } from "firebase/auth";
  import { auth } from "$lib/firebase";
  import { user, authLoading } from "$lib/stores/user";

  let { children } = $props();

  onMount(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      user.set(currentUser);
      authLoading.set(false);
    });

    return unsubscribe;
  });
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
{@render children()}
