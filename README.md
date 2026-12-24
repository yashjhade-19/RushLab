# RushLab 3.1

[Open RushLab 3.1](https://yashjhade-19.github.io/RushLab/) · [Download the standalone app](https://github.com/yashjhade-19/RushLab/raw/refs/heads/main/RushLab.html) · [Simulation model](ENGINE.md) · [Architecture](docs/Architecture.md)

RushLab is an interactive system design lab. Draw how requests travel through a web application, send virtual traffic through it, and compare what happens before and after one change.

![RushLab home with an interactive sample architecture](RushLab.png)

## Sign in or explore as a guest

[Open the account site](https://rushlab.friendlybroom128.chatgpt.site/) or choose **Log in** or **Register** on GitHub Pages. Select **Continue with ChatGPT**. The first time you sign in, choose a display name and create your RushLab workspace. Next time, signing in reopens the dashboard. The account menu under **Profile** includes the sync status and **Log out**. RushLab never handles passwords.

- Signed-in projects, run history, practice scores and rate overrides sync to the account site. Wait for **Synced** before closing or switching devices. If you edit the same account in two tabs, the older copy cannot overwrite newer edits. Export your changes before refreshing a stale tab.
- **Continue as guest** uses the current browser only. Existing local profiles remain available under **Profile** in guest mode. Anyone with that browser can open them. Guest data is never automatically transferred into an account.
- **Move a project** by opening the original guest workspace, selecting **Share → JSON**, signing in, then choosing **Projects → Manage or import → Import**. Each origin has separate browser storage, so export on the same site or file where you created the design.

## Take a guided tour

1. [Open the live simulator](https://yashjhade-19.github.io/RushLab/). Choose **Continue as guest** or sign in. Click the mint robot in the lower-right corner. Choose **How do I start?** and **Try a guided example**. This creates a separate Flash sale workspace.
2. In RushBot, click **Analyze my design** and **Apply trial and compare**. The database capacity rises from 800 to 1,200 operations per second. Rejections fall from 1,650 to zero.
3. Look at the traffic path. At the peak of 2,400 requests per second, 70% of requests are reads and 80% of reads hit the cache. About 44% of traffic still reaches storage, or 1,056 operations per second. That explains why the original database fell behind.
4. Close the comparison and open [Planner](https://yashjhade-19.github.io/RushLab/#Planner). Try 10,000 active users making 12 requests per minute, with 20% growth and a peak multiplier of 1. Test the resulting 2,400 requests per second, then review the example rates under [Costs](https://yashjhade-19.github.io/RushLab/#Costs).

If you used another hosted copy, export your design as JSON there. On this site, choose **Projects → Manage or import → Import**. Each site stores its workspaces separately.

## Open the app offline

Extract the ZIP, then open **RushLab.html** in a modern desktop browser. Everything the app needs is in that file. It sends no traffic to real services. It requires no account, API key, Node installation or Java runtime to use.

If local files are blocked by your browser, run the included Docker package or use the source setup below. Local storage availability depends on your browser. Save a JSON copy of important work using the folder menu. Storage on different browsers, file paths and hosted addresses is separate.

## From users to traffic

Estimate requests per second by multiplying active users by average API calls per user per second. For example, 1,000 active users making one API call every five seconds generate 200 req/s on average. Set Requests / sec to 200 and choose Steady to try this case. For a spike, enter the expected peak instead. Capacity is an input in requests per second. Measure your application on real hardware before translating this into CPU, memory or hosting costs.

## A two-minute demo

1. Choose **Open studio**. Open **Flash sale** in the folder menu. The first run is calculated automatically. If you previously changed it, choose **Restore template**, then run once.
2. Open **Details**. The database spent a full second at 100% utilization. The system lost 1,650 requests.
3. Select **Database**, change capacity from 800 to 1200 and click **Run simulation**. Playback defaults to 5× speed. Click **Finish run** to see the final figures immediately.
4. Open **Compare**. Losses fell to zero. P95 fell from 285.8 to 36.1 milliseconds. Fourteen requests were still processing at the end.
5. Open **Server outage**. Move the replay slider to 15 s. The offline server is dimmed. A load balancer routes new traffic around it. Select **Finish run** to return to the summary.

The [original project report](docs/RushLab-report.pdf) and [presentation](docs/RushLab-viva.pdf) cover the 2.0 simulator and its four challenge solutions. The 3.0 guide below covers the expanded project.

## What you can do in 3.1

- **Home and Projects** give you 14 runnable scenarios and a blank canvas. The gallery creates copies. Projects opens your edits. Signed-in workspaces sync across devices. Guest profiles stay in the browser.
- **Studio** includes 17 component types. Use the component search and select a node to edit it. A red indicator means the component is close to saturation. Try Auto scaling, Circuit breaker, Network lag and Read replicas to study recovery and routing.
- **RushBot** is a local, rule-based guide. Drag the mint circle with a mouse or finger. With the launcher focused, arrow keys move it and Home resets it. Try “What should I do next?” on any section, “Why is my database red?” on Flash sale and then “What if I increase it to 1,200?”. It uses the page, selection and simulator to answer supported questions. It can miss unfamiliar wording. A trial changes the project only when you apply it.
- **Generate** recognizes six common workloads from keywords. Try “a photo gallery with 1,500 requests per second”. Check the chosen pattern, select a service layout and open the proposed design in a new workspace.
- **Planner** turns users, calls per minute, growth and burst size into peak demand. It tests bounded samples and tries capacity changes. The highest passing sample is an observed result. It cannot establish an exact maximum or guarantee production performance.
- **Costs** multiplies editable hourly rates by average instance counts and monthly hours. Example prices are hypothetical USD rates. Update them to match any hardware changes. **Browse vs buy** is a separate experiment about read and write patterns.
- **Learn** has a component explorer, six quiz questions and the original four challenges. **Interview** opens a fresh exercise with a five-minute timer. Click View brief in the studio to revisit the requirements. Submit to review scores. Leaving the exercise or reloading the tab ends the timer. This is self-directed practice.
- **History** keeps 12 recent manual runs per profile. Restore a snapshot in a new project or compare it with the current design.
- **Share** downloads PNG, SVG or Mermaid diagrams, exports JSON and prepares printable reports. A hosted copy can share an editable design in a URL fragment. A link contains the component names and configuration. Avoid sensitive data. Opening it requires confirmation before saving a copy. Use JSON to move between different sites or offline files.

### A useful college demonstration

Generate a two-server store, test a forecast of 10,000 active users making 12 requests per minute with 20% growth, then inspect a peak of 2,400 requests per second. Schedule a server outage, compare before and after, and discuss whether adding capacity or changing routing addresses the measured loss. Show the cost assumptions and export a diagram for your report.

## Explore

| Feature | Where to find it |
| --- | --- |
| Design a system | Open the folder menu, create a blank workspace and drag or click components. Select Connect, then select a source and destination. Select a line to disconnect it. |
| Configure traffic | Click the background. Choose a steady workload, ramp or spike. Set the peak request rate and duration. |
| Change a server | Click its icon to edit capacity and schedule an outage. |
| Compare routing | Select a load balancer, then **Compare policies**. Applying a suggestion edits the design. Run it to update results. |
| Investigate delays | Pause playback or click a chart after a run. Hover or use arrow keys to inspect a sample. |
| Try a controlled experiment | **Browse vs buy** compares two fixed workloads independent of your current design. |
| Practice | **Challenges** lists four scored scenarios. Pick one and open its workspace. Restore the template if other changes interfere. |
| Share | Export a complete design from the folder menu or download a run including measurements. Import either JSON file as a new workspace. Results are recomputed from the design. Print Details or Compare to PDF. |

## Build the source

Use Node.js 24 and npm from the directory containing package.json.

```sh
npm ci
npm run dev
```

For verification and packaging, run the following in a new terminal.

```sh
npm test
npm run release
npm run preview -- --port 4173 --strictPort
```

The release command writes dist/index.html and refreshes RushLab.html. Keep the preview running and run these commands in another terminal for browser checks.

```sh
npx playwright install chromium
npm run smoke
node offline.mjs
```

The last check runs the standalone HTML from disk with network access disabled. CHROMIUM_PATH can point to an existing Chromium installation. TEST_URL can point to the local server under test. The default is http://localhost:4173.

## Docker and deployment

Run `docker compose up --build` in this directory. Open http://localhost:3000. Stop it with `docker compose down`. Docker serves the shipped RushLab.html via Nginx. Run `npm run release` first after editing source. If port 3000 is busy, change the host-side number in compose.yaml.

The app can also run on any static host. Upload the contents of dist after a build. Two GitHub workflows are included. Verify runs on pushes and pull requests. To publish, set the GitHub Pages source to GitHub Actions. Run **Publish RushLab to GitHub Pages** manually on main or start a release commit message on main with `[deploy] ` including the space. The workflow checks the published file against the build and runs the browser tests on the public URL. No private data, credentials, or browser storage are included in the deployment. Public hosting can expose the source and examples.

### Account hosting

GitHub Pages and the standalone file run the guest app. Sign-in opens the dedicated RushLab site. Its Worker runs behind Sites authentication and reads the authenticated user ID supplied by that platform. Never expose this handler on a server that accepts visitor-supplied identity headers. The static site deploy workflow does not update the Worker.

Run `npm run build:site` to generate the Worker at `dist/server/index.js` and the D1 migration in `dist/drizzle`. Package `drizzle/` at the root of the deployment archive alongside `.openai/hosting.json` and `dist/server/index.js`. The Sites manifest binds the database as `DB` and omits the static directory. Run `npm run test:accounts` after building with Chromium installed to exercise the client and Worker with simulated identities and a temporary SQLite database.

## Technical references

- [Simulation and algorithms](ENGINE.md)
- [Related projects and analytical check](RESEARCH.md)
- [Architecture and data model](docs/Architecture.md)
- [Viva preparation](docs/Viva.md)
- [Example comparison from the app](docs/comparison.pdf)
- [Bundled licenses](NOTICES.txt)

The app uses React, TypeScript, SVG, Vite, Vitest and Playwright. It runs a bounded model in the current browser tab. Real traffic, automatic retries, database replication lag, open socket lifetimes and actual cloud billing are outside the model. Large graphs may briefly occupy the main browser thread.
