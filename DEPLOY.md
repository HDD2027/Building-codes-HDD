# Deploying the prototype to Netlify

This repository is a static site. `index.html` is the whole app, `netlify.toml` tells Netlify to publish the repository root, and `_headers` and `robots.txt` ask search engines not to index it.

## One-time setup

1. In Netlify, choose **Add new site → Import an existing project → GitHub**.
2. Authorize the Netlify GitHub app for `HDD2027/building-codes-hdd` if prompted.
3. Select the repository. Leave **Build command** empty. The publish directory is set to `.` by `netlify.toml`.
4. Click **Deploy**. Netlify gives the site a `*.netlify.app` address.

After that, every push to `main` redeploys the site automatically.

## Privacy before you share the link

- The site is public. Anyone with the link can open it, even though search engines are asked not to index it. Robots are only a request, not access control.
- The prototype contains placeholder data only. Do not add client projects, Harris standards, or other private material until access control is in place.
- Netlify's site password and access-control features depend on your plan. Check the current pricing before turning one on. Nothing in this repository enables a paid feature.

## Not yet included

The real version needs server-side storage, accounts, and a database. Those would run on Netlify Functions and a database service that Netlify or a partner provides. Some of these may cost money, so they need your approval before they're set up.
