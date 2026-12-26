---
title: How one line gets from my finger to your home screen
date: 2026-12-26
summary: Doodly is a shared drawing app for a handful of friends. This is how it works, what breaks it, and why it is built the way it is.
---

![Two phones showing the same drawing. The one on the right is a moment behind.](/blog/how-one-line-gets-to-your-home-screen/hero.png "You are drawing a cloud on the left. On the right, I watch the same line arrive, a fraction of a second behind.")

I wanted to draw with my friends from our phones, and have the drawing sit on the home screen where we would see it. Some of us use Android and some use iPhone. It had to cost close to nothing, and it had to feel smooth, because nobody keeps using a drawing app that stutters.

So I built [Doodly](https://draw.neerajkulkarni.in/). Up to five people share a square sheet of paper. Two can draw at the same time while everyone watches the lines grow. On Android, a widget shows the latest picture.

The easiest way to explain it is to follow one line: under a finger, across to a friend, into the database, and out to a home screen. Most of the interesting decisions come from what can go wrong on the way.

## You can't draw on a widget

The original idea was to draw directly on the home screen. I looked into that first, and it doesn't work.

An iPhone widget accepts taps on buttons and toggles, plus links into its app. Your code isn't running while the widget is on screen. iOS shows a stored copy of the view, so there is nothing there to follow a finger. Regular Android widgets allow taps and vertical swipes. Newer Android versions have a system that can follow a drag, but I found no documented way to get a whole stroke back out of it.

That settled the shape of the product. The widget shows the drawing, and tapping it opens a real canvas. An iPhone widget is out of scope for now, so iPhone friends use the web page.

## The parts

![Architecture: a canvas page and an Android widget on one side, Supabase Realtime and Postgres on the other.](/blog/how-one-line-gets-to-your-home-screen/1-architecture.png "Live points and saved lines take separate routes. The widget has its own, read-only route.")

There are three parts:

- **The canvas page** does the drawing, syncing and offline work. It is written in TypeScript and builds to a single HTML file.
- **The Android app** is a thin Expo shell. It carries that same HTML file inside a WebView and adds the widget.
- **Supabase** is the whole backend: anonymous sign-in, a Realtime channel for each drawing, and Postgres. There is no server of my own.

Using one canvas everywhere was the biggest cost saver. The risk was that a WebView would feel worse than native drawing. I made that an explicit stop point: draw fast on real phones before building anything else, and if only the Android app felt slow, replace its canvas with a native one and keep the same line format. It felt smooth in the browser, and so far the app has given me no reason to build the native version.

## One rule: the saved line is the drawing

A shared canvas wants two things that pull against each other. It should be instant, and everyone should end up with the same picture. Doodly handles these separately.

![Sequence: points stream to the friend as a preview, then the finished line is saved, announced and fetched.](/blog/how-one-line-gets-to-your-home-screen/2-two-paths.png "The dashed route is fast and allowed to fail. The solid route is slower and is the one that counts.")

While you draw, your phone streams points to your friends as a **preview**. Previews are never stored. When you lift your finger, the phone sends the **finished line** to Postgres, which gives it a place in the order and tells everyone something changed. The saved line then replaces the preview.

Whatever is in Postgres is the drawing. Everything else is a copy that can be thrown away and rebuilt. Many of the edge cases later in this article have the same boring answer, which is to throw the copy away and ask the database.

## Under the finger

Your own line never waits for the network. It is drawn straight from touch input.

The paper is a grid of 10,000 by 10,000 units, whatever the screen size, so a line lands in the same spot on every phone and in the widget. Each point is three small whole numbers: x, y, and the milliseconds since the previous point. That third number matters later.

Phones report far more points than a line needs. When you lift your finger, the phone drops every point it can spare, under two conditions. The line may not move by more than 5 units, which is about a fifth of a pixel on a 400-pixel canvas. The timing may not shift by more than about 50 milliseconds. In a simulation of 60 hand-like strokes, 99 points became 29 on average. The first 17 real lines I saved averaged 348 bytes each. I had estimated 4,000 to 7,000 bytes for the same thing as plain JSON.

The order of operations turned out to be important. The line is smoothed first and simplified second, and its width is constant. If the width depended on speed, or smoothing ran last, removing points would visibly change the line at the moment you let go.

Long lines were the other problem. My first version reshaped the whole line on every frame, so a one-minute scribble got slower as it grew. On a throttled processor it reached 17.7 ms of script in the worst frame, more than the 16.7 ms a 60 Hz screen allows. Now the older part of the line is painted once onto a hidden canvas and only the newest piece is redrawn. The worst frame in the same test dropped to 5.9 ms, and it stays flat for the whole minute.

## Across to a friend

Sending every point as it happens would waste messages, so the phone groups them and sends ten times a second. Drawing each group as it lands would make the line hop forward in chunks.

Instead, the receiving phone **plays the line back**. Every point carries its time, so the line grows at the speed it was drawn, including the pauses. Playback starts 100 ms after the first group arrives, which gives slow messages room to turn up.

![Timeline of points drawn, arriving unevenly, and played back smoothly.](/blog/how-one-line-gets-to-your-home-screen/3-playback.png "Messages arrive unevenly. Playback hides that behind a small delay, and catches up when one is really late.")

If a message is later than that, the line stops and then plays faster, up to twice the speed, until it has caught up. It doesn't jump. If a finished line falls more than two seconds behind, the phone gives up on the performance and shows the whole thing.

I like this part of the app the most. You can see someone hesitate.

### Living inside the free plan

The free Supabase plan allows 100 live messages a second for the whole project, and a message counts once when sent and once for each person who receives it. Two people drawing with five connected uses 2 × 10 × 5, which is exactly 100.

That sum shaped three behaviours:

- Nothing is streamed when nobody else is there.
- Only two people can draw at once in a drawing. A third person's line appears right away while the server checks, then fades with a message saying why.
- If the server cuts a phone off for sending too much, that phone halves its rate, down to two messages a second, and doubles it again after each quiet minute. Each message says how often its sender is sending, so friends' phones know to play that line further behind.

The two drawing places are a traffic limit and not a security rule. If the server doesn't answer within three seconds, the line is kept. I didn't want a busy network to cost anyone a drawing.

## Into the database

Every change to a drawing goes through a database function that first locks that drawing's row. Two people finishing a line at the same instant are put one after the other, and that order becomes the stacking order on every phone.

Each stroke carries two numbers:

- Its **position** is set once, when it is first saved, and never changes. It decides what is painted on top of what.
- Its **revision** is the drawing's change counter at the moment the stroke last changed. It decides what a phone still needs to fetch.

I could have used one number for both. Restoring a cleared drawing is where that falls apart.

![Three strokes through a clear and a restore, with their position and revision.](/blog/how-one-line-gets-to-your-home-screen/5-two-numbers.png "After a restore, the house and sun return underneath the cat, and every phone still learns that they changed.")

Clearing hides the strokes and raises their revision. Restoring raises it again, so every phone hears about it, while the positions stay put. The old drawing slides back in *under* whatever was drawn since.

Each stroke's ID is made on the phone. If the reply to a save gets lost and the phone sends it again, the database sees the same ID and returns the original answer. A retry can't make a second line.

I also decided against a conflict-resolution library, the usual choice for collaborative editors. Each stroke is its own row with one author, and nobody edits a stroke after it is drawn. There is nothing to merge, only an order to agree on, and a row lock does that.

## Hearing about it

When a function changes a drawing, the database announces the new revision **in the same transaction**. If the save fails, no announcement goes out. The announcement contains only a number. Phones never tell each other that something was saved.

![A lost announcement creates a gap in the numbers, and the phone fetches what it missed.](/blog/how-one-line-gets-to-your-home-screen/4-repair.png "Revision 43 was lost on the way. The phone notices when 44 arrives, and asks for everything after 42.")

A phone that knows revision 42 and hears 44 has missed something, so it asks for everything after 42. That covers a message lost in the middle. A lost *last* message leaves no gap to notice, so an open drawing also compares its number with the database every 30 seconds.

If a phone's number is somehow higher than the database's, its copy can't be right. It throws the copy away, keeps its unsent lines, and loads the drawing again.

Treating announcements as hints had a pleasant side effect. Realtime checks permission when a phone joins the channel, and can't limit which kinds of message a member then sends. So a member could fake an announcement. All it would do is make the other phones ask the database a question.

## Erasing, undoing and clearing

The eraser doesn't delete anything. An eraser stroke is a stroke like any other: saved, ordered, streamed and undoable, and it reveals paper where it passes. Undo it and the lines beneath come back. It costs a small row instead of freeing one, which I think is a fair price for never losing somebody's drawing to a slip.

You can undo your own last 20 lines and nobody else's. Clear is open to everyone, since a rule about who may clear seemed worse than a way to take it back. Anyone can restore the latest clear for 24 hours.

One case took some thought. Two people clear at the same moment, somebody having drawn a dot in between. The second clear would replace the first as "the latest", and restore would bring back one dot. So a clear also says which revision the person was looking at. If somebody else has cleared since, the second one does nothing.

## When the connection goes

Finished lines go into a queue that is copied to the phone's own storage. They are sent in order, one at a time, and leave the queue only when the database confirms them. You can draw in a tunnel, close the page, open it the next day, and the lines go out then.

"Offline" needs a careful definition, too. Doodly says it when the phone reports it or when the last request got no answer at all. A paused server that sends back an error is a different problem, and gets a different message.

If you were away from a drawing for more than 30 seconds, you don't just get the new lines. You watch them being drawn, with their original timing, squeezed to fit in 15 seconds. You can skip it, and starting to draw skips it too. There's no automatic replay if your phone is set to reduce motion.

## Out to the home screen

A widget can't run the canvas, so it needs a picture.

![After five quiet seconds a phone makes a picture and publishes it. The drawer's own widget updates at once and friends' widgets at their next check.](/blog/how-one-line-gets-to-your-home-screen/6-widget.png "Your own widget updates in seconds. A friend's waits for its next check.")

After five quiet seconds, or when you leave the app, the phone that made the last change paints a 512-pixel PNG from saved lines only. It uploads that with the revision it shows. The database keeps it only if it is newer than the one it has, so a slow phone can't replace a new picture with an old one.

What if that phone dies first? Everyone else with the drawing open waits twice as long, checks whether the picture is still missing, and only then makes one. If nobody is there, the next person to open the drawing does it.

The widget doesn't share the app's sign-in. When two parts of an app refresh the same session, they can sign each other out. The widget gets its own random key, stored on the server only as a hash, which can do two things: list your drawings and fetch their pictures.

A widget also has to look right when things are wrong. With no connection it keeps the last picture. If the drawing is empty, it invites you to start. If you were removed, the picture goes and it asks you to choose another drawing.

The weak spot is speed. Your own widget updates about 5 to 10 seconds after your last line. A friend's widget learns about it when they next open the app or at its next check, and Android allows those every 30 minutes at best, or later when the phone is asleep. Push messages would fix that, at the price of a second backend service. I want to know whether the wait bothers anyone before I add one.

## Edge cases, in one place

| What goes wrong | What happens |
|---|---|
| A save succeeds but its reply is lost | The phone sends it again and the database returns the first answer |
| A friend clears the drawing before that retry | The answer says the line is gone, so the phone takes it off |
| A friend's phone dies halfway through a line | The preview disappears after 10 seconds of silence |
| The last message of a live line is lost | The saved line takes over after half a second of silence |
| Another phone sends a malformed message | It is checked before anything is drawn, and ignored |
| The database refuses a line for good | The whole line is removed and you are told |
| You undo a line that is still being sent | The undo queues behind the save, so they can't race |
| A line is extremely long | It is split into linked parts, and one undo removes them all |
| A phone was away for more than six days | It reloads the whole drawing, because deletion markers are kept for seven |
| The last creator leaves | The member who joined earliest takes over |
| Your app is too old for the server | It asks you to update, stops syncing, and keeps your unsent lines |

## Who can see what

People sign in anonymously with a nickname. Every table has row-level security based on membership, and the page can't write to a table directly. It can only call functions that check who is asking. The database sets a line's author and order, whatever the phone claims.

Invite codes have eight random characters, expire after a week, are stored hashed, and allow ten wrong guesses an hour. Removing someone ends their database access at once and cancels the invite they may still have.

Drawings are not end-to-end encrypted. As the person running the database, I could look at them, and my friends should know that.

## How I made the decisions

Most of them came down to four questions.

**What is the cheapest thing that can prove me wrong?** The build order was canvas, then live drawing, then app and widget. Each step answered the question most likely to end the project.

**Who gets to decide?** Whenever two phones could disagree, the database decides. That removed whole categories of bugs, and it is why the sync code can be suspicious of everything it hears.

**What should it cost when it fails?** A traffic limit may cost smoothness and never a line. A failed picture upload may cost freshness and never an error on the canvas.

**Can I change my mind later?** Update rate, smoothing delay, drawing places and picture size all live in one database row, with allowed ranges enforced. I can tune the app without shipping it.

Here are the main choices next to what I turned down:

| Choice | Instead of | Because |
|---|---|---|
| One web canvas everywhere | A native canvas for each platform | It was smooth enough, and there is only one to fix |
| Whole strokes as rows | Storing every point, or a merge library | Strokes don't change, so only their order can conflict |
| Database announces changes | Phones telling each other | An announcement can't exist without its save |
| Playback with a small delay | Drawing points as they land | 100 ms is hard to notice and stutter isn't |
| Two drawing places | Unlimited drawing | The free plan's message limit |
| Pictures in Postgres | A storage bucket and server functions | One small picture per drawing, deleted along with it |
| 30-minute widget checks | Push from day one | One backend, until testing says otherwise |

Two of these replaced my own plan. Pictures were going to live in file storage, with three server functions around them, until I noticed that one small image per drawing is just a column. The replay was going to remember the last revision you saw. But restoring a clear gives old strokes a new revision, so you would have sat through a replay of things you had already seen. It remembers the position instead.

## What the real phone taught me

The widget did nothing the first time it ran on my Pixel. The app only listens to messages from its own canvas, and compares the sender's address to be sure. On that phone, the WebView reports the address without its final slash. Every message was thrown away by a security check that was working as written.

Then the canvas stayed blank after the widget's list of drawings closed, which needed its own fix.

Neither showed up in the automated tests. Those open the built page in real browsers as two or three people, draw with a pointer, and compare what the screens show. They cover a lot: lost messages, late ones, crossed lines, clears in the middle of a stroke. The database rules have their own tests, which also run on the real server. But the browser tests run against a stand-in for it, and a stand-in only misbehaves in ways I thought of.

## What I would tell you to steal

If you are building anything live and shared, split the fast path from the true path early. Let the fast one be lossy, and make sure the true one can rebuild everything. Once that was in place, each edge case became a small question about how a phone finds out it is wrong.

Doodly is at [draw.neerajkulkarni.in](https://draw.neerajkulkarni.in/). You need an invite to join a drawing, because it is still a small test among friends.
