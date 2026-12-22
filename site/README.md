# The public pages

## The privacy policy

`privacy.html` is the privacy policy. Publish this folder with GitHub Pages (or any static host)
on your domain, and set the address in the app's builds as `EXPO_PUBLIC_PRIVACY_URL`.

Everything highlighted yellow in the page is a blank to fill in before publishing: your name, the
support and grievance email, the hosting provider, your server's address, how long logs are kept
and the date. The 30-day backup claim also needs confirming with the hosting provider you choose.
Read it once more against what the app does at the time you publish, and have someone qualified
check it if you can.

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
