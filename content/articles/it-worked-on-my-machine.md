---
title: It worked on my machine. It didn't work on my friends'.
date: 2026-12-27
summary: My multiplayer jigsaw passed 273 tests and couldn't let anyone in. What was broken, why the error message made it worse, and why the tests never noticed.
---

I made a [jigsaw puzzle](https://jigsaw.neerajkulkarni.in) you can solve with friends. You pick a photo, it gets cut into pieces, and you send a link to up to seven people.

I tested it with two browser windows on my laptop. Both showed the same scattered board, and the player list said 2 of 8. All the automated tests passed. So I sent the link out.

Several people opened it, looked at a loading screen for 15 seconds, and got this:

> Couldn't connect - this can happen on some mobile networks
>
> Switching to Wi-Fi, or trying from a different network, usually gets through.

They switched networks. It kept happening.

## The error message was guessing

I wrote that Wi-Fi advice before anything had gone wrong. It was fixed text, and the app showed it for every kind of failed connection. It couldn't tell whether the network was at fault, or whether the person hosting had closed their laptop.

It sounded like it knew, though. So people did what it said, and we all spent time on the one thing that turned out not to help.

The screen did tell me something by accident. To get that far, a friend's browser had already found the room, loaded the photo, and seen that a host was online. All of that worked. The only step left was the two browsers connecting to each other.

## Two browsers trying to meet

The game has no server of its own. One player's browser is the host, which keeps the real state of the puzzle, and everyone else connects straight to it. The technology is WebRTC, the same one video calls use in a browser. A small online service introduces the players, then steps aside.

The hard part is that almost nobody's computer has a public address. You sit behind a router, and the router only lets in replies to something you sent. So each browser first asks a public server "what address do you see me at?", and passes the answer to the other side.

With many routers, that works. Stricter ones, common on mobile data and in offices, open a different door for every place you talk to. The address the public server saw was a door opened for that server. A friend who knocks there gets no answer.

![Two panels. Without a relay, the friend knocks on a door the host's router opened for someone else, and is ignored. With a relay, both players connect out to it and it passes messages between them.](/blog/it-worked-on-my-machine/1-relay.png "Both routers allow outgoing connections, so meeting in the middle works.")

The usual answer is a relay, a server that both players can reach and that passes messages between them. I didn't have one. My whole setup for this was a single line naming a single address server.

That also explains why switching networks didn't help. A connection has two ends, and everyone was connecting to the same host. If the host's router is a strict one, a friend who moves to Wi-Fi has changed only their own half of the problem.

I should have seen it coming. My own notes already said I had only tried this on one machine. Two windows on one laptop don't need to get past a router at all, so my test had skipped the part that was broken.

## Three more bugs behind it

The missing relay explained the pattern, but while tracing it I found other things that could break a connection on their own.

### Addresses that arrived too early

Browsers send the addresses they can be reached at one by one, as they find them. The host has to finish reading the friend's opening message before it can accept any. Addresses often arrived before that, the browser refused them, and my code ignored the refusal.

![Timeline. The friend sends an opening message and then two addresses. The host is still reading the message when they arrive. Before the fix they were dropped, and now they wait in a queue.](/blog/it-worked-on-my-machine/2-too-early.png "The one that gets lost may be the only one that works.")

The same thing happened in the other direction. On one laptop you'd never notice, because some address always gets through. Across the internet there may be only one that works.

Now early addresses wait in a queue until the other side is ready for them.

### A "Try again" button that didn't

Each device keeps the same player ID between visits. When a friend's first attempt failed, the host held on to the dead connection under that ID until its own timer ran out. If the friend pressed "Try again" in the meantime, the host saw an ID it already had, assumed it was a duplicate, and said nothing.

So they waited another 15 seconds and got the same message. I think this is what made it feel hopeless. Now a second attempt replaces the first.

### A host who wasn't there

The list of who is online runs a little behind. If the host shuts their laptop, they still look present for a while, and friends try to connect to nobody. Then they were told to check their Wi-Fi.

## Why 273 tests said it was fine

The tests don't use a real browser connection. They use a stand-in I can control, which is normal. Mine had all the right functions, but it accepted addresses at any time, in any order. A real browser refuses them until it's ready.

So the bug couldn't happen in the tests. I could have written another hundred and they would have passed too.

The new stand-in refuses early addresses the way Chrome does. I also added tests that run the real host code against the real friend code, with only the network between them faked. There are 317 now. To check that they were worth having, I undid each fix in turn and made sure something failed.

They still can't tell me about routers. Only two people on two networks can do that.

## Adding the relay

I used Cloudflare's, so there's no server for me to look after. It does need a password, and anything I put in the game's code can be read by anyone who opens it. A password in there would be a free relay for strangers.

So the real key stays on a small server function. The browser asks it for a temporary password, which stops working after 12 hours. There's no sign-in, so anyone could still ask for one. I accepted that, because a password that expires does much less damage than one that doesn't.

Then I nearly got caught by the same mistake again. If the relay can't be reached, the game carries on without it, which seemed kind. After I set everything up, the function was rejecting every request because a header was missing. The game carried on without a relay, exactly as designed, and the only sign was a warning in the browser console. I found it because I checked the live address instead of trusting that it was done.

## Saying what went wrong

The game now has a different message for each kind of failure.

![Before, five different problems led to one message about mobile networks. Now each has its own message.](/blog/it-worked-on-my-machine/3-messages.png "Only some of these are about the player's network.")

My favourite is the one for when no relay is set up: "This is a setup problem, not your connection." It would have saved everyone the network switching.

It also gives up sooner when the host never answers, after 8 seconds, and waits longer when a connection is under way, up to 30.

## What I'd do differently

I'd try it on two real networks before sending anyone a link. A phone on mobile data and a laptop on Wi-Fi would probably have shown me this in a minute.

I'd also be more careful with error messages. If the code doesn't know why something failed, the message should say that. A confident guess is worse than "something went wrong", because people believe it.

The puzzle is at [jigsaw.neerajkulkarni.in](https://jigsaw.neerajkulkarni.in). Send the link to someone on a different network. That's the test I skipped.
