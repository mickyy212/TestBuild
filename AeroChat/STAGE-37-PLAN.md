# Stage 37: pictures in chat and the phone app

**Status: prepared, not live.** Needs Joey's YES before anything is sent.

From `parity/pictures-phone` (cldmaude-design/OwnVersion, b24e2cd) on top of live Stage 36 (a1324da).
No game rules change, so `CFG.lightStage` stays 36. How it works: `PHONE-APP-LIVE.md`.

Changed while preparing: the phone layout is for phones and tablets only (a narrow PC window keeps the desktop layout);
removed a Tailscale sentence from the offline page; added the chat link to What's new.

## Still to do before and after sending
- Set `picphone-1`'s `at` in `whatsnew.js` to the send time.
- Point the send file at this branch.
- Run `node tests/run.js node` and the screen tests on Joey's PC.
- Check the droplet's free disk space, `tailscale funnel status`, and decide whether backups copy `pics/`.
- Try it on a real Android phone and iPhone.
