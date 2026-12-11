# 017. The live copy runs in a container on our own server

**Decision.** The public copy of By Right runs as one container (a sealed package holding the app and everything it needs) on the Hetzner server we already rent, at https://byright.moodyco.dev, read-only.

**Why this came up.** Judges can click a link faster than they can clone a repository. The app is unusual to host: Relate runs inside the app and loads a native library, and it reads a 14 MB folder from disk. It also holds the whole graph in memory, about 770 MB at start. A host that gets this wrong shows judges an error page on deadline day.

**Options.**

1. A serverless host such as Vercel (the app is started fresh for each burst of visits). Free and quick to set up. The cost: every cold start would reload the graph, the native library and the 130 MB search model may not fit its limits, and there was no time left to find out.
2. Our own server, one long-running container behind the web proxy already on that machine. The graph loads once and stays loaded. The cost: the server also runs other live sites, so a runaway app could hurt them, and we maintain it ourselves.
3. No live copy; the video and repository carry the entry. Costs nothing and risks nothing. The cost: judges cannot try it.

**What we chose and why.** Option 2. Tarik asked for a deploy; Claude picked the server and the container after reading what the machine was running. The container is capped at 2 GB of memory and two processor cores, and the proxy limits each visitor to 20 requests a second, so it cannot starve its neighbours. The reset route for what-if edits is off because the vault path is not set, and the Graph screen refuses writes.

**What we gave up.** Visitors cannot make their own what-if edit on the live copy. It shows one saved example instead (the RM4 edit from the video, in `store.example/`, built once from a scratch copy of the rule notes), and the screen says so. That adds a second 14 MB folder to the repository. Updates are manual: copy the code to the server, rebuild, restart. The site shares a machine with other projects.

**How we'll know if this was right.** The site answers at its address through judging, the container stays under its 2 GB cap, and the other sites on the server stay up.

**What actually happened.**

