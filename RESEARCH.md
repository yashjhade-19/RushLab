# RushLab · Related work and project contribution

Interactive simulators are an established way to study system design. RushLab lets a student change a single setting, replay the same traffic and explain the effect on latency, losses and unfinished work.

| Project | What its authors describe | What that means for RushLab |
| --- | --- | --- |
| [Breakscale](https://github.com/workersio/breakscale) | Building a system, applying load and observing where it breaks | Finding bottlenecks visually is established practice. |
| [SystemForge](https://github.com/vijaygupta18/system-design-simulator) | Architecture design problems, traffic simulation and interview scoring | Interview practice and automated scoring already exist. |
| [loadsketch](https://github.com/minchenlee/loadsketch) | Browser simulations with queues, guided lessons and hidden-fault exercises | A teaching simulator can help students practice diagnosis without running a cluster. |
| [LoadForge](https://loadforge.com/) | Cloud load testing for websites and APIs | The original working name is in commercial use. RushLab runs a local model and sends no load to the portal. |

This comparison draws on project descriptions and documentation. It does not establish worldwide novelty or independently validate other tools' accuracy.

## A reproducible experiment for the viva

Hold the architecture, incoming rate, run length and cache settings constant. Change only the share of shoppers browsing products versus ordering. Compare the two runs side by side. A cached product description can spare the database a read. An order still needs a durable write.

For a simple analytical check, assume one database operation per uncached request, equal read and write costs, no upstream limit and a 75% hit rate among reads. At 1,200 requests per second, the expected database demand is

```text
database operations/s = incoming requests/s × (1 − read fraction × hit rate)
```

| Workload | Reads | Writes | Cache hits/s | Database demand/s |
| --- | ---: | ---: | ---: | ---: |
| Product browsing | 90% | 10% | 810 | 390 |
| Order rush | 20% | 80% | 180 | 1,020 |

With capacity for 800 operations per second, the second workload adds about 220 operations per second to the backlog until a finite queue fills. Even a perfect read cache leaves 960 writes per second. Adding application servers alone cannot fix that deficit.

These figures are hand calculations for a hypothetical workload.  In a simulation, check the traffic that actually reaches the cache, the queue limits and the duration of overload before comparing observed throughput with offered demand.

The contribution to defend is the controlled read/write comparison and its explanation. A strong demo predicts the failure, changes one input, then uses the measured gap to justify a design change.
