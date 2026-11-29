XADON · GROUP-FITTED UPDATE
===========================
1) CLEAN PREMIUM REPLIES (no boxes, no cards)
   Every group + admin command reply was rewritten one-by-one in the
   same fitted style as .ping:
     ❖ Group muted successfully ◉
     ⟶ only admins can send messages now
   - Rare premium unicode marks, unique per command (◈ ◇ ⊘ ♛ ⚠ ⦿ …)
   - Every reply ends with the eye unicode ◉ + ⟶ detail line
   - Same tiny signature as ping/anti (⌬ botname · premium)
   - No emojis, no ╭─╮ boxes anywhere in group/admin replies.

2) .setformat CONTROLS GROUP REPLIES
   All group/admin text now flows through reply() → fmt.sendFormatted,
   exactly like .ping. Switching format (raw / clean / mono / neon /
   canvas / animated / …) restyles group replies too. Media/pin/poll/
   delete/react system calls are untouched (same as .ping behaviour).

3) NEW src/commands/admin/ DIRECTORY
   - src/commands/group/  = normal member commands (33: afk, rules,
     tagadmins, vote, pin, quiz, confess, groupinfo …)
   - src/commands/admin/  = admin-only commands (70: mute, unmute,
     kick, promote, demote, warn, tagall, hidetag, kickall, disarm,
     slowmode, schedule, welcome, goodbye …)
   Menu now lists GROUP and ADMIN as separate categories.
   Only internal ref update: handler closetime path → admin/closetime.

New file: src/lib/groupline.js — g.say / g.list / g.cardS builders.
