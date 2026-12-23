# RushLab 2.0

[Try RushLab in your browser](https://rushlab.friendlybroom128.chatgpt.site/) · [Project report](docs/RushLab-report.pdf) · [Presentation](docs/RushLab-viva.pdf)

RushLab is an interactive system design lab. Draw how requests travel through a web application, send virtual traffic through it, and compare what happens before and after one change.

![Flash sale with a saturated database](RushLab.png)

## Open the app

Extract the ZIP, then open **RushLab.html** in a modern desktop browser. Everything the app needs is in that file. It sends no traffic to real services. It requires no account, API key, Node installation or Java runtime to use.

If local files are blocked by your browser, run the included Docker package or use the source setup below. Local storage availability depends on your browser. Save a JSON copy of important work using the folder menu. Storage on different browsers, file paths and hosted addresses is separate.

## From users to traffic

Estimate requests per second by multiplying active users by average API calls per user per second. For example, 1,000 active users making one API call every five seconds generate 200 req/s on average. Set Requests / sec to 200 and choose Steady to try this case. For a spike, enter the expected peak instead. Capacity is an input in requests per second. Measure your application on real hardware before translating this into CPU, memory or hosting costs.

## A two-minute demo

1. Open **Flash sale** in the folder menu. The first run is calculated automatically. If you previously changed it, choose **Restore template**, then run once.
2. Open **Details**. The database spent a full second at 100% utilization. The system lost 1,650 requests.
3. Select **Database**, change capacity from 800 to 1200 and click **Run simulation**. Playback defaults to 5× speed. Click **Finish run** to see the final figures immediately.
4. Open **Compare**. Losses fell to zero. P95 fell from 285.8 to 36.1 milliseconds. Fourteen requests were still processing at the end.
5. Open **Server outage**. Move the replay slider to 15 s. The offline server is dimmed. A load balancer routes new traffic around it. Select **Finish run** to return to the summary.

The [project report](docs/RushLab-report.pdf) includes all four sample solutions. Try them yourself before reading the answers.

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
```

CHROMIUM_PATH can point to an existing Chromium installation. TEST_URL can point to the local server under test. The default is http://localhost:4173.

## Docker and deployment

Run `docker compose up --build` in this directory. Open http://localhost:3000. Stop it with `docker compose down`. Docker serves the shipped RushLab.html via Nginx. Run `npm run release` first after editing source. If port 3000 is busy, change the host-side number in compose.yaml.

The app can also run on any static host. Upload the contents of dist after a build. Two GitHub workflows are included. Verify runs on pushes and pull requests. Publishing requires an explicit manual run after configuring GitHub Pages to use GitHub Actions. No private data, credentials, or browser storage are included in the deployment. Public hosting can expose the source and examples.

## Technical references

- [Simulation and algorithms](ENGINE.md)
- [Related projects and analytical check](RESEARCH.md)
- [Architecture and data model](docs/Architecture.md)
- [Viva preparation](docs/Viva.md)
- [Example comparison from the app](docs/comparison.pdf)
- [Bundled licenses](NOTICES.txt)

The app uses React, TypeScript, SVG, Vite, Vitest and Playwright. It runs a bounded model in the current browser tab. Live infrastructure, real requests, network delays, automatic retries, database replication and cloud billing are outside the model. Large graphs may briefly occupy the main browser thread.
