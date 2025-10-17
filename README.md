This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

# Developing Locally

1. Setup the .env.local file with environment keys from your Admin
1. Install web dependencies with `npm install`
1. Install functions dependencies with `cd functions && npm install && cd ..`
1. Run functions in seperate window with `cd functions && npm run serve`
1. Run web app in seperate window with `npm run dev`


Open [http://localhost:3000](http://localhost:3000) with your browser to see the web app.

Functions can be CURLed to `http://127.0.0.1:5001/dynamic-re/us-central1/{functionName}`

# Firebase Hosting

Web app is hosted on [Google Firebase](https://console.firebase.google.com/u/0/project/dynamic-re/hosting/sites/dynamic-re)

App also uses[Firebase Functions](https://console.firebase.google.com/u/0/project/dynamic-re/functions), the code for which is a Node app in `./functions/`

## Deploying

### Deploying Next.js app

```bash
npm run deploy
```

### Deploying Firebase Functions

```bash
cd functions && npm run deploy
```

### Deploying Firestore configurations
```bash
npm run deploy:firestore:config
```

## Debugging

### Debugging Firebase Functions

`firebase functions:log --only portfolioRouter | tail -10`

Logs for the functions can be found in [Google Cloud Logs Explorer](https://console.cloud.google.com/logs)

# Information

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Next.js

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Function should allow unauthenticated invocations

The Firebase Function was returning a 401 "The request was not authorized to invoke this service" error because Firebase Functions v2 runs on Cloud Run and requires authentication by default.

[Read More](/wiki/UnauthenticatedInvocationFunction.md)