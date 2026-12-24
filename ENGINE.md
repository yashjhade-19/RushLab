# How the simulation works

RushLab runs a discrete-event simulation in your browser. It sends no traffic to the systems being modeled. All capacities are hypothetical. Use results to explore how a design behaves under stated assumptions. Production sizing requires separate measurements.

## Flash sale experiment

Customers browse products or place orders. A cache can serve a popular product description, but every order has to reach the database.

1. Connect users to a load balancer rated at 5,000 requests per second. Connect the balancer to two API servers rated at 1,450 each. Connect both servers to the same cache rated at 4,000. Give the cache one database rated at 800.
2. Select a 30-second spike at a peak of 2,400 requests per second. Set the read share to 70% and the hit rate among reads to 80%.
3. Predict which tier will saturate. Each server sees at most 1,200 requests per second. The cache absorbs about `0.70 × 0.80 = 56%` of requests. That leaves approximately `2,400 × 0.44 = 1,056` database operations per second at peak. A third server would leave that demand unchanged.
4. Run the simulation, then repeat with only the database changed to 1,200 operations per second.

| Database capacity | Arrivals | Completed | Rejected | In flight at 30 s | Rejected share | p95 latency |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 800 | 39,315 | 37,651 | 1,650 | 14 | 4.20% | 285.8 ms |
| 1,200 | 39,315 | 39,301 | 0 | 14 | 0% | 36.1 ms |

The mixed-workload test in [engine.test.ts](src/engine.test.ts) verifies these numbers. Try changing reads to 40% with a perfect hit rate. Writes alone now demand 1,440 database operations per second at peak. Which intervention would you test next?

## Three more experiments

### Which server should receive the next request?

Send 800 requests per second through a load balancer rated at 2,000. Connect two API servers rated at 250 and 750 to a database rated at 1,000. Run steady traffic for 10 seconds. Change only the load balancer policy between runs.

| Policy | Decision | Expected observation |
| --- | --- | --- |
| Round robin | Take turns across healthy servers. | The smaller server receives 400 req/s and eventually rejects some requests while the larger one has spare capacity. |
| Weighted round robin | Give each healthy server a share proportional to capacity. | The two servers receive 200 and 600 req/s. Both settle at 80% utilization. |
| Least outstanding | Choose the server with the fewest requests in service or waiting. Rotate ties. | This configuration sustains 800 req/s. The smaller server runs close to full utilization. |

Smooth weighted round robin maintains a score for each server, initially zero. On each assignment, add each healthy server’s capacity to its score. Pick the highest score, breaking ties by link order, and subtract the sum of healthy capacities from the winner. Offline servers keep their existing scores until recovery.

### What happens when a server fails?

Raise both servers to 1,000 req/s, keep the 800 req/s traffic, and take one server offline from 3 to 7 seconds. During those four seconds the other server handles all new assignments. The failed server loses queued and in-service requests. Requests that already reached the database can still succeed. After 7 seconds the recovered server starts empty.

The model assumes immediate health checks by explicit load balancers. A load balancer with no healthy targets rejects the request itself. Direct connections from users still send requests to failed servers, which reject them. A full queue on a healthy server also rejects a request. There are no retries.

Outage times are integer seconds with `0 ≤ start < end ≤ duration`. At each integer time the engine first finishes service events due at that instant, then applies the new health state, then processes new arrivals. Frame number 4 therefore records the outage interval from 3 to 4 seconds. The first outage frame includes losses of outstanding work.

### Does a larger message queue always help?

Connect users → 500 req/s API server → 270 jobs/s message queue → 1,000 req/s database. Run a 10-second spike peaking at 400 req/s. Compare a buffer of 50 jobs with the default 3,000. The smaller buffer fills and drops work. The larger one can store the burst and drain by the end, but P95 completion time exceeds one second.

A message queue models a bounded FIFO buffer and a pool of consumers. Capacity controls the total consumer rate. Buffer size ranges from 0 to 100,000 waiting jobs, excluding those already being processed. Every job on this path enters the queue. Consumers send work to storage, and latency includes waiting, processing, and database time. An early acknowledgement to the client is outside this model. Watch the number of unfinished jobs as well as rejections. A bigger buffer can hide a sustained deficit until it fills.

## Model assumptions

- **Arrivals.** Requests arrive at evenly spaced intervals within each simulated second. Steady uses the configured rate. Ramp grows linearly from 10% to 100% over the run. Spike starts and ends near 25%, builds from 20% to 35% of the elapsed window, holds high until 65%, then falls until 80%. A deterministic per-second factor in the range 0.85–1 adds variation, with the center second fixed at the configured peak.
- **Routing.** The total rate splits evenly among user groups. Forks default to round-robin order. An explicit load balancer adds its own routing policy, health checks, service time, queue and capacity limit. Parallel databases represent independent partitions. No request fans out to multiple copies.
- **Valid graphs.** Every path goes from users through an optional load balancer, an API server, optionally either a cache or a message queue, and a database. Each graph allows up to 64 nodes and 256 links. Component capacity ranges from 1 to 100,000 req/s. The simulated workload runs for 1–60 seconds at a configured rate of 1–5,000 req/s. Forward-only edges rule out cycles. Requiring inputs and outputs for intermediate components also prevents disconnected subgraphs.
- **Service.** Each station has identical workers. For capacity `C` and target service time `T` in seconds, worker count is `max(1, round(C × T))`. Each worker takes `worker count / C` seconds per request. The model targets 2 ms at load balancers and caches, 20 ms at API servers, 10 ms at queue consumers and 12 ms at databases. Integer worker counts adjust those times slightly to preserve capacity. A 500 req/s API server has ten 20 ms workers.
- **Queues.** Except for explicit message queues, busy stations hold up to `ceil(C / 4)` waiting requests, approximately a quarter second of work. Once full, they reject each excess request immediately. Workers process requests in first-in, first-out order. A request releases its worker before reaching the next tier. For simultaneous events, downstream departures take priority.
- **Cache.** Every request traversing the cache pays its service cost. A read hit finishes there. Writes and misses go to storage. Two reproducible random draws per incoming request decide read status and potential cache hit, starting from seed 2026. Changing capacity preserves the same input sequence. The model assumes a warm cache with a fixed hit probability.
- **Scope.** The model omits retries, cache eviction, database locks, replication lag, persistent connection state and cross-region routing. Storage handles one operation per visit. Slow responses do not increase the number of arrivals.

## Reading a frame

[simulate](src/engine.ts) produces one frame per simulated second. Incoming and throughput count arrivals and completions during that second. A backlog can drain after a spike, so throughput may exceed incoming. Utilization is the percentage of available worker time used in the interval. Queue length is an end-of-second snapshot and excludes work already in service.

The `down` list holds offline component IDs for this interval. The `rejected` map attributes cumulative losses to each component, including interrupted requests. Its values sum to `failed`. Sent, completed and failed totals are cumulative. The remaining work is `sent − completed − failed`. The simulation stops at the duration boundary without draining queues. Error percentage is cumulative rejections divided by arrivals. Cumulative p95 is the nearest-rank 95th percentile of completed response times, rounded to 0.1 ms. It displays zero before any completion. Always read latency alongside rejections and unfinished work, since both are excluded from p95.

Run `npm test` to check the engine against exact light-load calculations, overload, cache behavior, traffic patterns, invalid graphs, routing policies, message buffers, outages and the flash sale experiment.


## Components and failures in version 3

A user group can enter a proxy, gateway, balancer, limiter, CDN, circuit breaker, API service or socket service. Application tiers can send work to a cache, queue, broker, worker, circuit breaker or storage. Caches lead to storage. Queues and brokers can feed workers. Loops are rejected. Multiple outgoing routes split traffic. They do not duplicate a request across all branches.

- A proxy skips unavailable targets. A gateway models routing and processing time. A limiter rejects arrivals beyond its allowance each simulated second. An open breaker rejects work for two seconds after a direct downstream rejection. This simple breaker does not inspect eventual responses.
- A CDN or cache can finish reads on a hit. The model samples one hit flag for each request. Serial cache layers therefore share a hit decision. Offline cache layers bypass new requests to the next tier. In-flight work is lost when a component goes offline.
- A read replica handles reads if it is healthy. Connect a primary alongside it to handle writes and read fallback. Shards distribute requests using the upstream routing policy. Messages through WebSocket nodes are modeled individually. Broker and worker stages approximate ordered processing. Object storage has its own service time.
- The optional network fault is an ingress delay in milliseconds with deterministic packet loss. It affects arrivals in the half-open interval from the start second up to the end second. Delayed packets can remain in flight at the end of a run. Lost packets are counted at the source.
- An API pool starts at its minimum size. At each one-second sample with no pending change, the controller compares utilization to the high and low thresholds. It schedules a single instance change after the specified delay, bounded by the pool limits. Existing work is rescheduled in FIFO order. The pool shares one finite queue. A node outage takes all its instances offline.
- The planner tests up to seven loads from 25% to 200% of forecast, clipped to 1–5,000 req/s. It checks zero losses, 99% completion and a P95 goal. A separate experiment makes at most five 50% capacity increases to busy components, preserving throttles, outages and the original design. Network loss cannot be repaired by changing server capacity.
- Each cost row uses the mean sampled instance count times the hourly price times hours. The default is 730 hours. A provisioned instance is billed during a simulated outage. The model omits egress, storage volume and taxes.
