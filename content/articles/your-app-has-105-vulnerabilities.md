---
title: 105 vulnerabilities, but can anyone reach them?
date: 2026-12-26
summary: How I built patchme, a tool that traces a web request to the vulnerable code, and what it taught me about saying "I don't know".
---

I scanned a small demo app, deliberately built on old libraries, and got 105 known vulnerabilities across 41 libraries. Now what?

Having a vulnerable library doesn't mean your app is exposed. The problem might be in one function out of a thousand. If your app never calls it, it can probably wait. If a public web page calls it, it can't.

I wanted to know how much of that a program could work out by reading an app without running it. So I built patchme, for Java apps written with Spring Boot. It gives you one report that answers three questions, with the evidence for each:

1. What should I fix first?
2. Can a request from outside reach the vulnerable code?
3. What will break in my code if I upgrade?

My example throughout is a library that reads settings files. Its flaw is that if the file says "create this kind of object", the library does it, whatever the object is. That's harmless if you wrote the file. If strangers can upload one, they may be able to run code on your server.

## How a scan works

![Diagram of a scan. Six steps run on your machine, from listing the libraries to tracing call paths. Each step asks one or two public sources over the internet, and the result is one report.](/blog/your-app-has-105-vulnerabilities/1-overview.png)

The first four steps look up public facts about your libraries. The last two look at your own code, and that's where most of the work went.

patchme never runs your app. Running unknown code to find out if it's dangerous seemed like a bad plan, and this way I don't need your database or passwords. The catch is that I see what the code could do, never what it did.

Your code also stays on your machine. Only library names and versions, vulnerability ids, and fingerprints of files it can't identify go out. They go to OSV for vulnerabilities, CISA for the ones being exploited now, EPSS for the odds of exploitation in the next 30 days, deps.dev and Maven Central for versions, and GitHub for the fixes.

## What to fix first

![Table with four invented libraries. The one being exploited now is first, the one most likely to be exploited is second, and the critical one is third.](/blog/your-app-has-105-vulnerabilities/2-ranking.png)

Most people sort by severity. I put it last, because it tells you how bad an attack would be and nothing about whether one is coming. patchme sorts by whether attackers are already using the hole, then how likely that is soon, then severity.

I didn't blend these into a score out of 100. Nobody can argue with a 73, but you can check "being exploited since April". If a value is missing, it sorts lowest and the report says it's missing.

## Can a request reach it?

This took most of the effort. patchme draws a map of which function calls which, known as a call graph. Then it looks for a path from your endpoints, the web addresses your app answers, to the vulnerable function, and prints every step.

![Diagram of a call path. A request arrives at a web address, passes through an interface that Spring fills in, enters the library, and ends at the vulnerable method. An old import job also leads to the library, but no request reaches it.](/blog/your-app-has-105-vulnerabilities/3-call-path.png)

The old import job in the picture calls the dangerous function too, but no request ever gets there, so it doesn't count.

### Spring hides the connections

In a Spring app, code often says "I need something that can read settings" without naming what. Spring picks a match and plugs it in at startup, so that call isn't in the code for me to read. In my first experiment a real path vanished because of this. patchme now looks for the same markers Spring does and works out which parts it will create.

I also tried assuming any candidate could be plugged in. Everything then reached everything, and after two minutes with 3 GB of memory it still hadn't finished. What worked was counting only the parts the app actually creates, a known technique called rapid type analysis. It found every path in my first small test in about half a minute.

### A path that couldn't exist

My test app had one address that builds a web link and another that reads a settings file. The analysis said the first could reach the settings library. They have nothing to do with each other.

![Two panels. With one shared map, address A appears to reach the vulnerable method through a part that only address B creates. With one map per address, only address B reaches it.](/blog/your-app-has-105-vulnerabilities/5-maps.png)

The link code says "take the next item from the queue" somewhere, and the settings library has something that behaves like a queue. The second address creates it, so on a shared map the first one seemed to use it.

Now each address gets its own map. That's slower, so a shared map runs first as a filter and only the addresses that might reach something get their own. An address that uses both libraries could still get a false path.

### Nobody names the bad function

This surprised me most. I checked 205 vulnerability notices for my sample apps, and none named the faulty function in a form a program could read. Some mention functions in the text, but they mention the safe alternatives right next to them.

So patchme works backwards from the fix:

1. 135 of the 205 notices link to the change that fixed the problem. The functions it touched are the suspects.
2. With no link, patchme compares the fixed version with the release just before it. That catches some innocent functions too, so the result is marked approximate.
3. If more than 50 functions changed, it gives up and says Unknown.

There's also a list of about 20 well-known vulnerabilities where the function was checked by hand.

### Who can call it

If there is a path, patchme reads the app's security rules and marks the address Public or Protected. It only understands rules in a simple, common form. It stops at the first one it doesn't understand and calls everything after that Unknown, because wrongly saying "Protected" is the worst mistake it could make here.

## What will the upgrade break?

patchme compares what your code uses with what the new version offers, and points to each place where something is gone or has changed shape, with the old form and the new one.

I looked at a popular tool that compares library versions first, but it lists everything that changed, whether or not you use it.

"Broken" here means your code won't compile, so I can use the compiler to check how often I'm right. If a function keeps its name but behaves differently, only your tests will notice, and the report says so.

A new Spring Boot version brings new versions of many other libraries, so one upgrade can fix a dozen findings. patchme puts that one first, and checks the suggested version for known holes of its own.

## When it says "I don't know"

A false alarm wastes your time. Telling you to ignore a real threat is far worse. So the verdicts are Reachable, No path found and Unknown. None of them says "safe", because not finding a path doesn't prove there isn't one.

![Decision diagram. If the vulnerable method is not known, the verdict is Unknown. If a path leads to it, Reachable. If a path could be hidden or the fix could be bigger than it looked, Unknown. Otherwise, No path found.](/blog/your-app-has-105-vulnerabilities/4-verdict.png)

Even with the function known, four things turn "No path found" into Unknown:

- A request reaches code that looks up functions by name while running. After that, a missing path means nothing for any library.
- The library is used by code that runs around every request, like a filter that inspects headers. That isn't an endpoint, so I don't start there.
- Spring itself uses the library, and may call it where I can't follow. This is 84 of the 105 findings in my demo report.
- The fix was bigger than its link.

I found the last one when an early version said "No path found" for a vulnerability I knew was reachable. The linked change was only part of the repair, and the part my app used had been fixed elsewhere. Now, if there's no path to the linked fix, patchme also compares the two releases. If your app reaches anything else that changed, it says Unknown. That turned two correct answers into Unknowns, and I'd do it again.

### Other things that went wrong

- Some library files don't say what they are, so patchme looks up a fingerprint. Maven Central's search timed out for 5 of 24 in my test. deps.dev found all 24. Anything still unidentified is listed as not checked.
- A scan with no internet would find zero vulnerabilities and look like great news. Failed lookups are now warnings at the top of the report. A busy service gets a few retries with pauses, then patchme stops and says so.
- An app package is a kind of zip file, and a tiny zip can unpack into something enormous or write outside its folder. patchme limits the size, rejects suspicious paths, and never unpacks the app's libraries to disk.
- A scan can need up to 3 GB of memory. If it runs out, you still get the ranking and upgrades, with Unknown verdicts.
- One notice listed only the Android version of a library as fixed, and patchme cheerfully suggested it to a server app. Now it sticks to the variant you have or suggests nothing.

## Decisions I'd defend

I built a throwaway call graph before anything else, since it was the biggest unknown. It gave me the approach, the memory budget and that false path from the queue.

Leaving out Java's built-in classes cut one scan from 31 seconds to 14. It could also hide real paths, so I kept them in. A small app takes a minute or two, which is fine before a release.

There's no AI in the verdicts. The same data should give the same answer, with a trail you can follow. If I add AI later, it will explain results and won't decide them.

The engine takes a file and returns a report, separate from the command you type. I can test it with recorded answers, and a web version can use it unchanged.

Just before release I found that a library I'd pulled in through another one had licence conditions I didn't want. I replaced it with a small piece of my own. Yes, my dependency tool had a dependency problem.

## Does it work?

I built seven small apps with old libraries and wrote down the right answer for 49 vulnerabilities before the first scan. I also ran the apps to record whether each vulnerable function was really called.

| | Correct | False alarms | Unknown |
|---|---|---|---|
| Functions found automatically | 18 | 9 | 22 |
| With the hand-checked list | 43 | 0 | 6 |

Don't expect the second row. I made that list for exactly these vulnerabilities. It shows that patchme follows paths well once it knows the faulty function. The first row is closer to what you'd get, and finding that function is the hard part.

In both rows, it never said "No path found" for something reachable. That's only 49 cases, and I used some of them to fix the tool, so take it as a good sign and no more.

I tried 133 upgrades and let the compiler judge. patchme predicted 69 of the 72 places that broke, with no false alarms. The first run found only 52 and raised two false alarms. I fixed the causes and measured again on the same apps, so the better number is partly me marking my own homework.

I started out treating every Unknown as a bug to fix. Now I think an Unknown with a reason is useful, because it tells you where to look. A wrong "you're fine" makes you stop looking.

Next is a web version you can try without installing anything. Then I want to work on those 22.

patchme is on [GitHub](https://github.com/dazkool223/patchme), with a sample report and the full benchmark results.
