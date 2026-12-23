Running this project MAY require access to the database through a firebase login, so it's recommended to go to where it is hosted
(Cyphr-b53ab.web.app)

However, if you can run it in the terminal with the firebase login & dependencies, it can be ran with:
```
npm run dev
```

It may require the creation/use of another firebase project, which when the sdk is installed can be done with:
```
firebase login
firebase init
```
Where then, the firebase.ts in src>lib>firebase.ts requires updates based on the project that you created in firebase

# The main page is stored in src>routes>+page.svelte

General dependencies are:
npm,
firebase sdk,
(and that should be it)
