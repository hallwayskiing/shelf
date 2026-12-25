# Reports of the runs

Everything here except the A/A experiments was run with real models on 2026-12-24. The commands write these reports to `runs/`. "Spent" is the total of the run folder at the time, and some commands share one.

| Report | Command |
| --- | --- |
| [pilot.md](pilot.md) | `npm run pilot -- --scenarios 175 --models gemini` |
| [recovery.md](recovery.md) | `npm run recover -- --models gemini` |
| [second-buyer.md](second-buyer.md) | `npm run second-buyer -- --models deepseek` |
| [repairs.md](repairs.md) | `npm run repairs -- --models gemini` |
| [loop.md](loop.md) | `npm run loop -- --models gemini` |
| [headroom.md](headroom.md) | `npm run headroom -- --models gemini` |
| [fact-check.md](fact-check.md) | `npm run exam -- --final --models gemini` |
| [calibration.md](calibration.md) | `npm run calibrate`, once for each batch |

Paid runs also need `--budget`. The handmade loop used version 1 of the merchant's prompt; the code now has version 2, which was used on the real products.
