# The public pages

## The privacy policy

`privacy.html` is the privacy policy. `.github/workflows/pages.yml` publishes it with GitHub Pages
whenever it changes on `main`, at <https://zumarzehgeer.github.io/assetManager/privacy.html>. GitHub
Pages has to be switched on once: Settings > Pages > Source > GitHub Actions.

Read it again against what the app does, and update the date, whenever one of these changes: the
hosting provider or its region, the server's address (the delete-account link), a paid Render or
Sentry plan (how long logs and crash reports are kept), or a new service that handles data. Have
someone qualified check it if you can.

## In the app

Settings shows the "Privacy policy" row once `EXPO_PUBLIC_PRIVACY_URL` is set, and the "Contact
support" row once `EXPO_PUBLIC_SUPPORT_EMAIL` is set.

## The page for deleting an account

It is served by the API itself, at `/delete-account` on the API's address. That address goes in the
Play Console. Set these on the server:

- `SUPPORT_EMAIL`: tells people who can't sign in whom to write to.
- `DEVELOPER_NAME`: Google Play asks for the page to name the developer.

## The Play data-safety form

Remember that Android Auto Backup can keep a copy of the app's data in the person's Google account.
The check for app updates sends Expo a random ID for each install and the IP address, account or not
(expo-updates' `EAS-Client-ID`). Check whether that has to be declared under _Device or other IDs_.
