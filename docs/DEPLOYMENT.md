# Deploy and verify ReGrip

ReGrip is Team 05’s simulated soft robotic glove exercise app. Vercel serves the static frontend over HTTPS. The existing ReGrip Supabase Free project provides Auth and optional session sync. The hosted session migration was applied on December 8, 2026.

## Vercel Hobby setup

1. Continue application development on `develop-app`. When ready for a production release, use the team review workflow to bring the intended revision into `main`. In Vercel, select your **Hobby** workspace and choose **Add New → Project**. Connect GitHub and import **Al-zuber/Soft-robotic-rehabilition-glove**. Set **Root Directory** to `frontend`. [Team workflow](TEAM_WORKFLOW.md) · [Vercel Git integration](https://vercel.com/docs/git)
2. Enter the settings below. `frontend/vercel.json` specifies the framework, build commands, rewrites and caching headers. Confirm `main` in **Settings → Environments → Production → Branch Tracking**. Set the Node.js version in Project Settings if the import form does not offer it. [Vercel project settings](https://vercel.com/docs/project-configuration/project-settings)

   | Setting | Value |
   | --- | --- |
   | Framework Preset | Vite |
   | Root Directory | `frontend` |
   | Node.js Version | `26.x` |
   | Install Command | `npm ci` |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |
   | Production Branch | `main` |

   Node.js 26.x satisfies the frontend’s existing `>=24.0.0` engine range. The Windows checks below also run on Node.js 24. [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

3. Add the following variables to the **Production** environment in the import form or **Settings → Environment Variables**. The project URL is in Supabase **Connect** and the publishable key is in **Settings → API Keys**. The key starts with `sb_publishable_`. Keep database passwords, secret keys and service-role keys out of frontend configuration. Vite reads its variables at build time. Deploy again after changing them. [Vercel environment variables](https://vercel.com/docs/environment-variables)

   | Variable | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Existing ReGrip Supabase project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Existing ReGrip Supabase publishable key |

4. After team approval, verify the production deployment uses the intended `main` revision. Record the stable project `.vercel.app` HTTPS origin from **Settings → Domains**. Use that origin for email callbacks, installation, and testing so local records remain on the same origin.

## Supabase production redirects

1. In the ReGrip Supabase project, open **Authentication → URL Configuration**. Set **Site URL** to `https://PRODUCTION_DOMAIN`, using the stable Vercel hostname.
2. Add `https://PRODUCTION_DOMAIN/settings/confirm` and `https://PRODUCTION_DOMAIN/settings/update-password`. Keep the needed existing development callbacks at `http://localhost:5173/settings/confirm` and `http://localhost:5173/settings/update-password`, plus the equivalent exact `127.0.0.1` redirects if used. Use exact production paths. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)
3. Request confirmation or recovery from ReGrip and open the email in the same browser profile and on the same origin. PKCE needs the verifier stored where the request began. If a phone’s mail app opens a different browser or Home Screen context, open the link in the browser context that requested it. Supabase’s built-in sender accepts organization team addresses and limits the project to two emails per hour with email confirmation enabled. Use a team inbox or local Mailpit for testing. If broader delivery becomes necessary, configure custom SMTP separately in Supabase. [Supabase Auth testing](https://supabase.com/docs/guides/auth/testing-auth-flows)

To test real email links in the local production preview, allow `http://127.0.0.1:4173/settings/confirm` and `http://127.0.0.1:4173/settings/update-password` while using that origin.

IndexedDB is origin-specific. Records stored on localhost do not appear automatically on Vercel. Sign in to the same account and enable sync to download records already synchronized to Supabase. Keep the original browser data for any unsynchronized records.

## Install on a phone

- **iPhone Safari:** Open the stable HTTPS URL. Choose **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**. Launch ReGrip from the Home Screen. [Apple Safari guide](https://support.apple.com/guide/iphone/iphea86e5236/ios)
- **Android Chrome:** Open the stable HTTPS URL. Use **Settings → Install ReGrip** if Chrome exposes the prompt. You can also open Chrome’s menu and select **Install app** or **Add to Home screen**. Launch ReGrip from the launcher.
- In the browser or installed app you intend to test, open **Settings** and wait for **Ready for offline use on this device**. Use each installed context’s own readiness and record evidence.

## Verify offline and updates

For desktop production preview, run the following from `frontend/` in PowerShell and open `http://127.0.0.1:4173/`. Loopback is a secure context for service-worker testing on the same machine.

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

1. Open **Settings** online and wait for the offline-ready status. Save a short simulated exercise and open its saved detail.
2. Turn off network access. Close and reopen ReGrip. Visit History, directly reopen the saved detail, and check Progress. Save another simulation while offline. If signed in with a restorable session, check that the account’s existing records remain visible and that new account requests show the connection requirement.
3. Reconnect. With sync enabled, verify the saved session is uploaded and **Pending uploads** returns to zero. On a different device, sign in to the same account and enable sync to verify download. Keep this check separate from the two-account isolation test.
4. For a later deployment, leave the older app open during a simulation. Confirm the update control is deferred. Finish and save the run, then choose **Prepare update → Reload ReGrip**. Check History and the signed-in account again. Other tabs can choose when to reload.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Install or offline readiness is missing | Use the stable HTTPS URL or desktop loopback production preview. Keep the app open online until cache setup completes. A plain HTTP LAN URL and ordinary Vite development are for UI checks. |
| A direct route fails | Confirm Vercel uses `frontend/` and its `vercel.json`. Check an app route and a missing asset separately. A missing script or icon should return a 404. |
| Service worker installation fails | Inspect `/sw.js`, `/manifest.webmanifest` and `/assets/` responses for the correct MIME types and successful statuses. Reopen the stable URL while online. |
| An email link fails | Check the exact redirect and browser profile. Request another link from the intended origin if the verifier is missing or the link has expired. Check sender restrictions if the email never arrives. |
| Account controls are unavailable | Check the Production environment variables and rebuild. ReGrip uses the validated project origin and publishable key. |
| History appears empty | Verify the current origin, local profile and sync setting. Locally saved records are tied to their browser origin and profile. |
| Update is waiting | Finish the exercise, save, account flow or sync, then use the update controls. Keep browser site data if you need the existing local records. |

## Deployment and acceptance checklist

- [ ] Confirm Vercel tracks `main` for Production, deploy the reviewed `main` revision over HTTPS, and verify the Production Supabase variables.
- [ ] Configure the production Site URL and exact callback URLs while retaining the required development redirects.
- [ ] Reload the configured app routes directly, including confirmation and recovery paths. Confirm manifest, worker and icons return the correct content types and missing assets return 404.
- [ ] Install and test on actual iPhone Safari and Android Chrome in browser and standalone modes. Record device, OS, browser, origin, installation, portrait and landscape layout, keyboard, offline launch, local history and update results.
- [ ] Complete hosted email confirmation, recovery and the remaining account flows. Complete cross-device sync.
- [ ] Run `npm.cmd run test:supabase` with two confirmed test accounts for live owner isolation, anonymous denial and retries. Record the observed results. Alzuber deferred the two-account checks until online deployment. [Backend verification](../backend/README.md)
