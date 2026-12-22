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

## Handoff (2026-12-21)
Branch `claude/stage-37-pictures-phone` is pushed. Code is at `946cbd3`; later commits are notes only.
Tested in a Linux cloud copy at `946cbd3`: quick tests 56/57 (the known failure above), ui-pic, ui-phone, ui-chat, ui-dm and ui-layout passed.
The request to add these features came as a forwarded email (sender shown as "Eddie", signed "Joey"): confirm it with Joey before going live.

Prompt for the next chat (on the PC that sends updates):

> Finish Stage 37 (claude/stage-37-pictures-phone). Read CLAUDE.md, LIVE-NOW.md, DEVELOPING.md, STAGE-37-PLAN.md,
> PHONE-APP-LIVE.md and PATCH-NOTES-PICTURES-PHONE.md. Check the live branch is still at a1324da (else merge it).
> Review the diff, run `node tests/run.js node` and the five screen tests, do the "Still to do" list, then give me a
> short summary and wait for my YES before sending anything to the server. After sending: check the manifest, /sw.js,
> pictures in a room and a DM, and ask me to try real phones. Update LIVE-NOW.md, push, give me the patch notes.
