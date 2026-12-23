# RushLab viva guide

## Opening explanation

“I built a browser simulator for testing design decisions. I draw the services a request passes through, set the capacity of each service, and run repeatable virtual traffic. I can then change one setting and measure how the number of completions, failures and waiting times changes.”

## Live demonstration

Show Flash sale, change Database capacity to 1,200 and compare. Then open Server outage and pause at 15 seconds. Finish with Email burst and explain why the bigger queue protects requests but delays delivery. Use the report if the demo computer blocks HTML.

## Questions to practise

1. **What makes this a simulation?** Each virtual request arrives at a specific time, waits for resources, completes service, and moves to another component or leaves the system. A simulated clock advances between events.
2. **What is throughput?** The number of requests completed per second. During backlog recovery it may exceed new arrivals.
3. **What is P95?** Sort completion times and take the nearest rank at 95%. A P95 of 36.1 ms means at least 95% of completed requests finished within that time.
4. **Why track failures separately?** Rejected work has no completion time. A system can look fast while discarding most requests.
5. **Why can additional servers fail to help?** If the database is saturated, the extra servers only feed the same limited resource.
6. **How does the cache affect writes?** A successful read hit completes at the cache. Writes always continue to storage in this model.
7. **How does weighted routing work?** The balancer adds each healthy server’s capacity to its running score, selects the highest and subtracts the total active capacity from the winner.
8. **Why do 18 requests still fail during the improved outage run?** They were already assigned to the failed server. Only new requests are rerouted. A production design might retry safe operations using idempotency keys.
9. **Why can a larger queue increase latency?** More jobs are admitted during a burst. Each job near the back must wait for earlier work. A queue cannot permanently compensate for insufficient processing capacity.
10. **How do you know the model is internally consistent?** At each sample, sent equals completed plus lost plus unfinished work. Tests also check boundary conditions and reproduce known examples.
11. **Can these numbers predict a production deployment?** Only within the assumptions. Production sizing needs measured service times, network delays, realistic arrivals and separate validation.
12. **Why use TypeScript throughout?** The editor and engine share data types, run offline, and can be tested independently. No server deployment is needed for teaching.

## Portfolio description

Built a React and TypeScript system design simulator with discrete-event scheduling, three load-balancing strategies, bounded queues, scheduled failures and interactive replay. Verified routing and workload experiments with Vitest and Playwright.

Use measured figures only as simulation results. Explain the assumptions behind any performance comparison.
