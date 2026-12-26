---
title: Building a shared drawing app on a free plan
date: 2026-12-26
summary: Doodly is a shared drawing app for a handful of friends. This is how it works, what breaks it, and why it is built the way it is.
---

![Two phones showing the same drawing. The one on the right is a moment behind.](/blog/how-one-line-gets-to-your-home-screen/hero.png "You are drawing a cloud on the left. On the right, I watch the same line arrive, a fraction of a second behind.")

I wanted to draw with my friends, some on Android and some on iPhone, and have the drawing sit on the home screen. It had to be smooth and cost close to nothing.

So I built [Doodly](https://draw.neerajkulkarni.in/). Up to five people share a square sheet of paper. Two can draw at once while everyone watches the lines grow, and an Android widget shows the latest picture.

## You can't draw on a widget

That was the original idea, and it doesn't work. An iPhone widget is a stored copy of a view, so it takes taps but can't follow a finger. Regular Android widgets allow taps and vertical swipes. Newer Android versions can follow a drag, but I found no documented way to get the whole stroke back out.

So the widget shows the drawing, and tapping it opens a real canvas. iPhone friends use the web page, with no widget for now.

## The parts

![Architecture: a canvas page and an Android widget on one side, Supabase Realtime and Postgres on the other.](/blog/how-one-line-gets-to-your-home-screen/1-architecture.png "Live points and saved lines take separate routes. The widget's route is read-only.")

The canvas page does the drawing, syncing and offline work, in TypeScript built into one HTML file. The Android app is a thin Expo shell that shows that file in a WebView and adds the widget. Supabase is the whole backend: anonymous sign-in, a Realtime channel per drawing, and Postgres.

One canvas everywhere kept the cost down and leaves only one to fix. If the WebView had felt slow, I'd have swapped in a native canvas with the same line format. So far I haven't needed to.

## The saved line is the drawing

![Sequence: points stream to the friend as a preview, then the finished line is saved, announced and fetched.](/blog/how-one-line-gets-to-your-home-screen/2-two-paths.png "The dashed route is allowed to fail. The solid one counts.")

While you draw, your phone streams points to your friends as a preview, which is never stored. When you lift your finger, it sends the finished line to Postgres, which gives it a place in the order and tells everyone something changed. The saved line replaces the preview.

Whatever is in Postgres is the drawing. Every other copy can be thrown away and rebuilt.

## Under your finger

Your own line is drawn straight from touch input and never waits for the network.

The paper is 10,000 by 10,000 units on every screen, so a line lands in the same spot everywhere. Each point is three small whole numbers: x, y, and milliseconds since the last point.

Phones report far more points than a line needs. When you lift your finger, the phone drops the spare ones, as long as the line moves by no more than 5 units and the timing by no more than about 50 ms. Five units is about a fifth of a pixel on a 400-pixel canvas. In a simulation of 60 hand-like strokes, 99 points became 29 on average. My first 17 real lines averaged 348 bytes each, against the 4,000 to 7,000 I'd estimated for plain JSON.

I smooth the line before dropping points and keep its width constant, or it would visibly change when you let go.

At first I reshaped the whole line every frame. On a throttled processor, a one-minute scribble hit 17.7 ms of script in its worst frame, and a 60 Hz screen allows 16.7. Now the older part is painted once onto a hidden canvas and only the newest piece is redrawn. The worst frame is 5.9 ms and stays flat for the whole minute.

## Across to a friend

![Timeline of points drawn, arriving unevenly, and played back smoothly.](/blog/how-one-line-gets-to-your-home-screen/3-playback.png "Messages arrive unevenly. A small delay hides it.")

The phone sends points in groups, ten times a second. Drawing each group as it landed would make the line hop, so the receiving phone plays it back using the times stored with the points. Playback starts 100 ms after the first group, to give slow messages room.

If a message is later than that, the line pauses, then plays at up to twice the speed until it catches up. If a finished line is more than two seconds behind, the phone just shows all of it.

This is my favourite part of the app. You can see someone hesitate.

### Living inside the free plan

Supabase's free plan allows 100 live messages a second for the whole project, counting one for sending and one for each person who receives it. Two people drawing with five connected is 2 × 10 × 5, exactly 100. So:

- Nothing is streamed when nobody else is there.
- Only two people can draw at once. A third person's line shows up right away while the server checks, then fades with a message saying why.
- A phone that gets cut off for sending too much halves its rate, down to two messages a second, and doubles it again after each quiet minute. Its messages include the current rate, so friends' phones know to play further behind.

The two-person limit is only about traffic, so if the server doesn't answer within three seconds, the line is kept.

## Into the database

Every change goes through a database function that locks the drawing's row first. Two lines finished at the same instant go in one after the other, and every phone stacks them in that order.

Each stroke has two numbers. Its position is set when it's first saved and decides what's painted on top. Its revision is the drawing's change counter when the stroke last changed, and tells a phone what it still needs to fetch.

![Three strokes through a clear and a restore, with their position and revision.](/blog/how-one-line-gets-to-your-home-screen/5-two-numbers.png "After a restore, the house and sun return underneath the cat, and every phone still learns that they changed.")

One number would do until you restore a cleared drawing. Clearing and restoring both raise the revision, so every phone hears about it, but the positions stay put. The old drawing comes back under whatever was drawn since.

The phone makes each stroke's ID. If the reply to a save gets lost and the phone sends it again, the database recognises the ID and returns the original answer, so you don't get a second line.

I skipped the conflict-resolution libraries collaborative editors usually use. Nobody edits a stroke after it's drawn, so there's nothing to merge.

## Hearing about it

![A lost announcement creates a gap in the numbers, and the phone fetches what it missed.](/blog/how-one-line-gets-to-your-home-screen/4-repair.png "Revision 43 was lost on the way.")

The database announces the new revision in the same transaction as the save, so a failed save announces nothing. The announcement is only a number. A phone that knows 42 and hears 44 asks for everything after 42. If the last message is the lost one, there's no gap to notice, so an open drawing also checks its number every 30 seconds.

If a phone's number is higher than the database's, its copy is wrong. It keeps its unsent lines, throws the rest away and reloads.

Realtime can't limit what kinds of message a member sends once they've joined, so someone could fake an announcement. All it would do is make the other phones ask the database a question.

## Erasing, undoing and clearing

The eraser doesn't delete anything. It's a stroke that shows paper where it passes, and it's saved, streamed and undone like any other. That costs a small row instead of freeing one, but nobody loses a drawing to a slip.

You can undo your own last 20 lines and nobody else's. Anyone can clear, and anyone can restore the latest clear for 24 hours.

Say two people clear at the same moment, and someone drew a dot in between. The second clear would become "the latest", and restore would bring back one dot. So each clear says which revision the person was looking at, and if someone else has cleared since, it does nothing.

## When the connection goes

Finished lines wait in a queue saved on the phone. They go out in order, one at a time, and leave the queue only when the database confirms them. You can draw in a tunnel, close the page, and the lines go out when you open it the next day.

Doodly says "offline" only when the phone does, or when the last request got no answer. A server error gets a different message.

If you were away for more than 30 seconds, you watch the new lines being drawn with their original timing, squeezed into 15 seconds. You can skip it, or just start drawing. It doesn't play if your phone is set to reduce motion.

## Out to the home screen

![After five quiet seconds a phone makes a picture and publishes it. The drawer's own widget updates at once and friends' widgets at their next check.](/blog/how-one-line-gets-to-your-home-screen/6-widget.png)

A widget can't run the canvas, so it needs a picture. After five quiet seconds, or when you leave the app, the phone that made the last change paints a 512-pixel PNG from saved lines and uploads it with its revision. The database keeps it only if it's newer than the one it has.

If that phone dies first, another one with the drawing open waits twice as long and makes it, or the next person to open the drawing does.

The widget has its own sign-in, because two parts of an app refreshing the same session can sign each other out. It uses a random key, stored on the server only as a hash, that can list your drawings and fetch their pictures.

With no connection, it keeps the last picture. An empty drawing invites you to start. If you were removed, the picture goes and it asks you to choose another drawing.

The weak spot is speed. Your own widget updates 5 to 10 seconds after your last line. A friend's updates when they next open the app or at its next check, which Android allows every 30 minutes at best, and later if the phone is asleep. Push messages would fix that but need a second backend service, so I want to know if the wait bothers anyone first.

## Edge cases, in one place

| What goes wrong | What happens |
|---|---|
| A friend clears the drawing before a lost save is retried | The answer says the line is gone, so the phone takes it off |
| A friend's phone dies halfway through a line | The preview disappears after 10 seconds of silence |
| The last message of a live line is lost | The saved line takes over after half a second of silence |
| Another phone sends a malformed message | It's checked before anything is drawn, and ignored |
| The database refuses a line for good | The whole line is removed and you are told |
| You undo a line that is still being sent | The undo queues behind the save, so they can't race |
| A line is extremely long | It's split into linked parts, and one undo removes them all |
| A phone was away for more than six days | It reloads the whole drawing, because deletion markers are kept for seven |
| The last creator leaves | The member who joined earliest takes over |
| Your app is too old for the server | It asks you to update, stops syncing, and keeps your unsent lines |

## Who can see what

People sign in anonymously with a nickname. Row-level security limits every table to members. The page can only write through functions that check who is asking, and the database sets each line's author and order whatever the phone claims.

Invite codes are eight random characters. They expire after a week, are stored hashed, and allow ten wrong guesses an hour. Removing someone ends their database access at once and cancels any invite they still have.

Drawings aren't end-to-end encrypted. I run the database, so I could look at them, and my friends should know that.

## Decisions

I built the canvas first and tried fast drawing on real phones, then live drawing, then the app and widget. That way, whatever was most likely to kill the project came up early. Update rate, smoothing delay, the drawing limit and picture size sit in one database row with allowed ranges, so I can tune them without shipping a new app.

I changed my own plan twice. Pictures were going to live in file storage with three server functions around them, until I noticed that one small image per drawing is just a column, deleted along with it. And the replay was going to remember the last revision you saw. But restoring a clear gives old strokes a new revision, so you'd have sat through things you'd already seen. It remembers the position instead.

## What the real phone taught me

The widget did nothing the first time it ran on my Pixel. The app only listens to messages from its own canvas and checks the sender's address. On that phone, the WebView reports the address without its final slash, so my own security check threw away every message. Then the canvas stayed blank after the widget's list of drawings closed, which needed a separate fix.

The automated tests caught neither. They open the page in real browsers as two or three people, draw, and compare the screens, with lost messages, late ones, crossed lines and clears mid-stroke. The database rules have their own tests, which also run on the real server. The browser tests use a stand-in for it, and that only misbehaves in ways I thought of.

If you're building something live and shared, split the fast path from the saved one early. Let the fast one lose things, and make sure the saved one can rebuild everything.

Doodly is at [draw.neerajkulkarni.in](https://draw.neerajkulkarni.in/). You need an invite to join a drawing, because it's still a small test among friends.
