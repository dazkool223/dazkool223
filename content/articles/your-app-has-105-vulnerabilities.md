---
title: Your app has 105 vulnerabilities. Which ones matter?
date: 2026-12-26
summary: How I built patchme, a tool that traces a web request to the vulnerable code, and what it taught me about saying "I don't know".
---

Modern software is mostly other people's code. A small web application might contain a few thousand lines that its team wrote, and dozens of libraries that somebody else did. When a security hole is found in one of those libraries, it goes into a public database, and a scanner can tell you that you have it.

That part works. I scanned one small demo application, deliberately built on old libraries, and got 105 known vulnerabilities across 41 libraries.

Then what?

"This library has a vulnerability" and "your application is exposed to it" are different claims. A library might have a thousand functions, with the problem in one of them. If your application never calls that one, the urgency drops a lot. If it calls it from a public web page, you have a bad afternoon ahead.

I got curious about the distance between those two claims. How much of it can a program cover by reading an application, without ever running it? I built patchme to find out. It works on applications written in Java with Spring Boot, a very common way to build the server side of a website.

It got further than I expected in some places. In others it got stuck on things I hadn't thought of.

## Three questions

patchme takes a finished, packaged application and answers three questions about it.

1. What should I fix first?
2. Can a request from outside reach the vulnerable code?
3. What will break in my code if I upgrade?

The output is one report. Each answer comes with its evidence, because an answer you can't check is only an opinion.

I'll use one example throughout. Imagine a popular library that reads settings files. Its flaw is that it is too obedient. If the file says "create this kind of object", the library creates it, whatever it is. Feed it a hostile file and an attacker may be able to run code on your server. Harmless if you only read files you wrote yourself. Serious if strangers can upload them.

## The big picture

![Diagram of a scan. Six steps run on your machine, from listing the libraries to tracing call paths. Each step asks one or two public sources over the internet, and the result is one report.](/blog/your-app-has-105-vulnerabilities/1-overview.png)

A scan is a line of six steps. The first four are about facts that anyone could look up: which libraries are in here, what is known about them, how urgent is it, and which version fixes it. The last two are about your code in particular, and they are where the work is.

Two choices shape everything else.

**The application is read, never run.** Running unknown code to find out if it is dangerous is a poor plan. Reading also means I don't need your database, your passwords or your test data. The price is that I only see what the code could do, never what it did.

**Your code stays on your machine.** patchme asks public services about the names and versions of your libraries, the published vulnerability ids, and the fingerprints of files it can't identify. The code itself is never sent.

The facts come from public sources. OSV is an open database of vulnerabilities. CISA, the US cybersecurity agency, keeps a list of the ones being exploited right now. EPSS estimates how likely each one is to be exploited in the next 30 days. deps.dev and Maven Central know about library versions, and GitHub has the fixes themselves.

## What should I fix first?

Most people sort by severity. I put it last.

![Table with four invented libraries. The one being exploited now is first, the one most likely to be exploited is second, and the critical one is third.](/blog/your-app-has-105-vulnerabilities/2-ranking.png)

Severity says how bad it would be if someone attacked you. It says nothing about whether anyone will. So patchme asks first whether attackers are already using this, then how likely that is soon, and only then how bad it would be. Every item in the report states the reason for its place in plain words.

This is a sort, not a score. I could have blended the three into a single number out of 100, and it would have looked more sophisticated. But nobody can argue with a 73. You can argue with "being exploited since April", and you can check it.

A small rule matters here. If a value is missing, it counts as the lowest, and the report says that it is missing. It doesn't quietly become a zero.

## Can a request reach it?

This is the part I was curious about, and it took most of the effort.

Think of a program as a city. Every function is a place, and every call from one function to another is a one-way street. If you draw all the streets, you get what is known as a call graph. The question "can an attacker reach the vulnerable code?" becomes "is there a route from the city gate to this building?"

The gates are endpoints, the web addresses your application responds to. The building is the vulnerable function. patchme looks for a route between them and prints it, stop by stop.

![Diagram of a call path. A request arrives at a web address, passes through an interface that Spring fills in, enters the library, and ends at the vulnerable method. An old import job also leads to the library, but no request reaches it.](/blog/your-app-has-105-vulnerabilities/3-call-path.png)

In the picture, the old import job also leads to the dangerous function. It doesn't count, because no request ever gets there.

It sounds like a school exercise in finding routes. There are two problems. The map is incomplete, and nobody tells you the address of the building.

### The map has missing streets

Spring applications are full of connections that don't exist in the code. A piece of code says "I need something that can read settings", and names no one. When the application starts, Spring finds a suitable candidate and plugs it in. That's pleasant for developers and awful for me, because the street I need is only built at startup.

If you ignore this, you miss real routes. In my first experiment, the path through one of these plugged-in parts vanished completely until I told the analysis which parts Spring would create. So patchme works that out before it draws anything. It looks for the markers that Spring itself looks for, and treats those parts as present.

You can also make the opposite mistake. Suppose you assume that any candidate anywhere could be plugged in. Now you miss nothing, but there are streets everywhere, and everything reaches everything. I tried this too. After two minutes with 3 GB of memory it still hadn't finished.

The middle way is to count only the parts that the application actually creates. It's a known technique called rapid type analysis. It found all the routes in my first small test, in about half a minute.

### One map was not enough

Then I found a route that couldn't exist.

My test application had an address that builds a web link, and another that reads a settings file. The analysis claimed that the first could reach the settings library. It can't. They have nothing to do with each other.

![Two panels. With one shared map, address A appears to reach the vulnerable method through a part that only address B creates. With one map per address, only address B reaches it.](/blog/your-app-has-105-vulnerabilities/5-maps.png)

Somewhere in the link-building code is a generic instruction, "take the next item from the queue". The settings library happens to contain something that behaves like a queue. Because the second address creates it, it was on the shared map, and the analysis concluded that the first address might be using it.

The fix was to give each address a map of its own. On the first address's map, the settings library is never created, so the false route is gone. This costs time, so patchme draws one shared map first as a quick filter, and only draws separate maps for the addresses that might reach something.

It isn't perfect. One address that uses both libraries could still get a false route. But a whole class of wrong answers went away, and I would never have predicted it from a whiteboard.

### Nobody tells you where the building is

This one surprised me most.

A vulnerability notice tells you the library and the affected versions. You would think it also names the faulty function. I looked at 205 of them for my sample applications, and none listed it in a form a program could read. Some mention function names in their text, but the same text also names the safe alternatives. A tool that grabbed those names could send you running from the cure.

So patchme works backwards from the repair. If you want to know which pipe was leaking, look at which one the plumber replaced.

1. **The fix itself.** Of those 205 notices, 135 link to the exact change that fixed the problem. The functions it changed are the suspects.
2. **Before and after.** If there's no link, patchme downloads the fixed version and the release just before it, and compares them. This finds more suspects, some of them innocent, so the result is marked as approximate.
3. **Giving up.** If more than 50 functions changed, nobody can say which one mattered. The answer is "Unknown".

There is also a short list of about 20 well-known vulnerabilities where the function was checked by hand. That list makes the results look much better, and I'll come back to why you should be suspicious of it.

### Is the door locked?

If there is a route, the next question is who can walk it. An address open to the whole internet is a different problem from one behind a login. patchme reads the application's security rules when they are written in a simple, common form, and marks the address as Public or Protected.

It reads them from the top and stops at the first rule it doesn't understand. Everything from there on is Unknown. Guessing "Protected" because most of the rules made sense would be the most dangerous mistake it could make.

## What will the upgrade break?

"Just upgrade" is easy advice to give. A new version can remove or rename things you depend on, and that fear is why so many upgrades sit in a backlog.

patchme compares what your code uses with what the new version offers. If something you use is gone or has changed shape, it reports the place in your code, with the old form and the new one. In our example, upgrading the settings library changes how you set it up, and the report points to the lines that need to change.

There are ready-made tools that compare two versions of a library, and I looked at a popular one first. It answers a different question. It lists everything that changed in the library, when you want to know what changed for you. A long list of differences that don't affect you is the same noise I was trying to get rid of. So patchme starts from your code and works outwards.

It also has to decide what counts as broken. I settled on a strict definition, that your code would no longer compile, meaning the build fails. I like that rule because there is a referee. The compiler either accepts the code or it doesn't, so I can measure how often I'm right.

What it can't see is a change in behaviour. If a function keeps its name but now returns something else, only your tests will notice. The report says so.

Upgrades also depend on each other. A new version of Spring Boot brings new versions of many other libraries, so one upgrade can fix a dozen findings. patchme puts that one first, and checks whether the suggested version has known holes of its own.

## The most useful answer is "I don't know"

A tool like this can be wrong in two ways. It can raise a false alarm, which wastes your time. Or it can tell you not to worry about something that is a real threat. The second is far worse, and most of the edge cases come down to avoiding it.

So there are three verdicts: Reachable, No path found, and Unknown. There is no verdict called "safe". Not finding a route doesn't prove that there is none.

![Decision diagram. If the vulnerable method is not known, the verdict is Unknown. If a path leads to it, Reachable. If a path could be hidden or the fix could be bigger than it looked, Unknown. Otherwise, No path found.](/blog/your-app-has-105-vulnerabilities/4-verdict.png)

"No path found" has to be earned. Here is what turns it into "Unknown" instead.

- **Code that chooses its target while running.** Programs can look up a function by name, and the name might come from anywhere. Once a request can reach code that does this, a missing route means nothing, for any library.
- **Doors beside the gate.** Some code runs around every request, such as a filter that inspects headers. It isn't an endpoint, so a route through it doesn't start where I look.
- **Spring itself.** If Spring uses the library, it may call it before or after your code runs, where I can't follow. This is the most common reason by far. In my demo report it accounts for 84 of the 105 findings.
- **A fix that was bigger than its link.** I learned this one the hard way.

An early version told me "No path found" for a vulnerability that I knew was reachable. The notice linked to a fix, the fix changed one part of the library, and the application didn't use that part. All correct, except that the linked change was only a piece of the full repair. The part my application did use had been fixed elsewhere.

Now, when patchme finds no route to what the linked fix changed, it also compares the two released versions. If your application reaches anything else that changed, the answer becomes Unknown. This turned two correct answers into Unknowns, and I'd make that trade again. A cautious tool costs you a few minutes of reading. A falsely reassuring one costs you the reason you installed it.

### When the outside world misbehaves

The other edge cases have less to do with theory.

**Libraries with no name tag.** Some files don't say what they are. patchme takes a fingerprint of the file and looks it up. I first planned to use Maven Central's search for this, but it timed out for 5 of 24 libraries in my test. deps.dev found all 24. Whatever still can't be identified is listed as not checked.

**A lookup that fails.** Without care, a scan with no internet connection would find zero vulnerabilities and look like great news. So failures become warnings at the top of the report. A busy service gets a few more tries with pauses in between, and if it stays busy, patchme stops asking and says so.

**A hostile file.** An application package is a kind of zip file, and a zip file can be a trap. A tiny one can unpack into something enormous, or try to write outside its folder. patchme limits how much it will unpack, rejects suspicious paths, and doesn't unpack the application's libraries to disk.

**Running out of memory.** Reading an application with all its libraries takes up to 3 GB. If that isn't enough, you still get the ranking and the upgrades, and the verdicts say Unknown.

**The wrong flavour.** Some libraries are published in variants, such as one for servers and one for Android phones. One security notice listed only the Android version as fixed, and patchme cheerfully suggested it to a server application. Now it stays with the variant you have, or suggests nothing.

## How the decisions were made

Looking back, few of the good decisions came from thinking hard. Most came from a small experiment that proved me wrong.

**Try the riskiest part first.** The call graph was the biggest unknown, so before building around it I wrote a throwaway version to see if it was possible in reasonable time and memory. It gave me the approach, the memory budget and the false route from the queue, all before I had committed to anything.

**Accuracy before speed.** I could make scans much faster by leaving out Java's own built-in classes. In the experiment that cut 31 seconds to 14. It could also hide real routes, so I left them in. A small application takes a minute or two. For something you run before a release, that's fine.

**No AI in the verdicts.** It would be easy to hand the notice to a language model and ask which function is at fault. But the same scan should give the same answer for the same data, and every verdict should come with a trail you can follow. A confident guess is the one thing I was trying to keep out. If I add AI later, it will explain results and won't decide them.

**One engine, one report.** The analysis is separate from the command you type. It takes a file and returns a report, and that is all it does. That made it simple to test, with recorded answers in place of the live services, and it means a web version can use the same engine unchanged.

**Read the licences.** While preparing the release I found that one library I had pulled in, by way of another, declared a licence with conditions I didn't want to take on. I replaced it with a small piece of my own. For a tool about knowing what's in your dependencies, it was a fitting thing to discover.

## So, does it work?

I built seven small applications with old libraries, and wrote down the right answer for 49 vulnerabilities before the first scan. To make sure those answers were right, I ran the applications and recorded whether the vulnerable function was really called.

**With functions found automatically:** 18 of 49 correct, 9 false alarms, and 22 Unknown.

**With the hand-checked list:** 43 of 49 correct, none wrong, and 6 Unknown.

The second line looks wonderful, and you shouldn't expect it. I made the hand-checked list for exactly these vulnerabilities. What it shows is that when the tool knows which function is faulty, it follows the routes well. The first line is closer to what you'd get on your own application. The hard part turned out to be learning where the building is, more than drawing the map.

The number I care about most is the same in both. It never said "No path found" for something that could be reached. That's on 49 cases, some of which I used to fix the tool, so treat it as a good sign and no more.

For upgrades, I tried 133 of them and let the compiler be the judge. patchme predicted 69 of the 72 places that broke, with no false alarms. But the first run found only 52, and raised two false alarms. I fixed the causes, then measured again on the same applications. The better figure is partly a figure about how well I did my homework.

I publish all of this next to the tool. A security tool that only shows you its best number is asking for trust it hasn't earned.

## What I took from it

I started with a question about how far you can get by only reading the code. The answer is quite far, with a wall at the end. When the faulty function is known and the code is ordinary, the route is there, printed line by line. When code picks its targets at runtime, or a framework does the calling, reading isn't enough.

What changed most was how I think about that wall. I began by treating every Unknown as a failure to fix. By the end I saw that an honest Unknown with a reason tells you where to look. A wrong "you're fine" tells you to stop looking.

Next is a web version, so you can try it without installing anything. After that I want to work on the 22.

patchme is on [GitHub](https://github.com/dazkool223/patchme), with a sample report and the full benchmark results.
