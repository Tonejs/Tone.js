import { expect } from "chai";

import { BasicTests } from "../../../test/helper/Basic.js";
import { Offline } from "../../../test/helper/Offline.js";
import { TickSource } from "./TickSource.js";

describe("TickSource", () => {
	BasicTests(TickSource);

	context("Constructor", () => {
		it("can pass in the frequency", () => {
			const source = new TickSource(2);
			expect(source.frequency.value).to.equal(2);
			source.dispose();
		});

		it("initially returns stop", () => {
			const source = new TickSource(2);
			expect(source.state).to.equal("stopped");
			source.dispose();
		});
	});

	context("Ticks", () => {
		it("ticks are 0 before started", () => {
			const source = new TickSource();
			expect(source.ticks).to.equal(0);
			source.dispose();
		});

		it("can set ticks", () => {
			const source = new TickSource();
			expect(source.ticks).to.equal(0);
			source.ticks = 10;
			expect(source.ticks).to.equal(10);
			source.dispose();
		});

		it("ticks increment at the rate of the frequency after started", () => {
			return Offline(() => {
				const source = new TickSource();
				source.start(0);
				return (time) => {
					expect(source.ticks).to.be.closeTo(time, 0.1);
				};
			}, 0.5);
		});

		it("ticks return to 0 after stopped", () => {
			return Offline(() => {
				const source = new TickSource(2);
				source.start(0).stop(0.4);
				return (time) => {
					if (time < 0.399) {
						expect(source.ticks).to.be.closeTo(2 * time, 0.01);
					} else if (time > 0.4) {
						expect(source.ticks).to.be.equal(0);
					}
				};
			}, 0.5);
		});

		it("returns the paused ticks when paused", () => {
			return Offline(() => {
				const source = new TickSource(2);
				source.start(0).pause(0.4);
				let pausedTicks = -1;
				return (time) => {
					if (time < 0.4) {
						pausedTicks = source.ticks;
						expect(source.ticks).to.be.closeTo(2 * time, 0.01);
					} else {
						expect(source.ticks).to.be.closeTo(pausedTicks, 0.01);
					}
				};
			}, 0.5);
		});

		it("reports the restart offset just after a stop and start at the same time", () => {
			const source = new TickSource(3);
			source.start(0);
			source.stop(1);
			source.start(1, 10);
			expect(source.getTicksAtTime(1)).to.be.closeTo(10, 0.01);
			// the first tick time of the restarted period is computed from the
			// frequency integral and can land a rounding error after the start
			expect(source.getTicksAtTime(1 + 1e-12)).to.be.closeTo(10, 0.01);
			expect(source.getTicksAtTime(1.5)).to.be.closeTo(11.5, 0.01);
			source.dispose();
		});

		it("uses an offset which is set a rounding error before a restart", () => {
			// one floating point step before 0.74
			const justBefore = 0.7399999999999999;
			const restarted = new TickSource(2);
			restarted.start(0).stop(0.74).start(0.74);
			restarted.setTicksAtTime(10, justBefore);
			expect(restarted.getTicksAtTime(0.74)).to.be.closeTo(10, 0.01);
			expect(restarted.getTicksAtTime(1.74)).to.be.closeTo(12, 0.01);
			expect(restarted.getSecondsAtTime(1.74)).to.be.closeTo(6, 0.01);
			restarted.dispose();

			const resumed = new TickSource(2);
			resumed.start(0).pause(0.74).start(0.74);
			// memoize the ticks of the pause
			resumed.getTicksAtTime(1);
			resumed.getSecondsAtTime(1);
			resumed.setTicksAtTime(10, justBefore);
			expect(resumed.getTicksAtTime(1.74)).to.be.closeTo(12, 0.01);
			expect(resumed.getSecondsAtTime(1.74)).to.be.closeTo(6, 0.01);
			resumed.dispose();
		});

		it("ticks restart at 0 when started after stop", () => {
			const source = new TickSource(3);
			source.start(0).stop(1).start(2);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(1.5, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(3, 0.01);
			source.dispose();
		});

		it("ticks remain the same after paused", () => {
			const source = new TickSource(3);
			source.start(0).pause(1);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(1.5, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(3, 0.01);
			source.dispose();
		});

		it("ticks resume where they were paused", () => {
			const source = new TickSource(2);
			source.start(0).pause(1).start(2);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(6, 0.01);
			source.dispose();
		});

		it("ticks return to 0 after pause then stopped", () => {
			const source = new TickSource(2);
			source.start(0).pause(1).start(2).stop(3);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(0, 0.01);
			source.dispose();
		});

		it("handles multiple starts/stops", () => {
			const source = new TickSource(1);
			source.start(0).stop(0.3).start(0.4).stop(0.5).start(0.6);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.1)).to.be.closeTo(0.1, 0.01);
			expect(source.getTicksAtTime(0.2)).to.be.closeTo(0.2, 0.01);
			expect(source.getTicksAtTime(0.3)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.4)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.6)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.7)).to.be.closeTo(0.1, 0.01);
			expect(source.getTicksAtTime(0.8)).to.be.closeTo(0.2, 0.01);
			source.dispose();
		});

		it("can get ticks when started with an offset", () => {
			const source = new TickSource(1);
			source.start(0, 2).stop(3).start(5, 1);
			expect(source.getTicksAtTime(0)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(6)).to.be.closeTo(2, 0.01);
			source.dispose();
		});

		it("can invoke stop multiple times, takes the last invocation", () => {
			const source = new TickSource(1);
			source.start(0).stop(3).stop(2).stop(4);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(6)).to.be.closeTo(0, 0.01);
			source.dispose();
		});

		it("can set multiple setTicksAtTime", () => {
			const source = new TickSource(1);
			source.start(0, 1).pause(3);
			source.setTicksAtTime(1, 4);
			source.stop(5).start(6);
			source.setTicksAtTime(2, 7);
			expect(source.getTicksAtTime(0)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(3.5)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(6)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(6.5)).to.be.closeTo(0.5, 0.01);
			expect(source.getTicksAtTime(7)).to.be.closeTo(2, 0.01);
			source.dispose();
		});

		it("can pass start offset", () => {
			const source = new TickSource(2);
			source.start(0, 2).pause(1).start(2, 1);
			expect(source.getTicksAtTime(0)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(5, 0.01);
			source.dispose();
		});

		it("can set ticks at any point", () => {
			const source = new TickSource(2);
			source.start(0, 2).pause(1).start(2);
			source.setTicksAtTime(10, 1.5);
			source.setTicksAtTime(2, 3.5);
			expect(source.getTicksAtTime(0)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(10, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(12, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(5, 0.01);
			source.dispose();
		});

		it("get the time of the ticks", () => {
			const source = new TickSource(2);
			source.start(0, 2).pause(1).start(2);
			source.setTicksAtTime(10, 1.5);
			source.setTicksAtTime(2, 3.5);
			expect(source.getTimeOfTick(2, 0.9)).to.be.closeTo(0, 0.01);
			expect(source.getTimeOfTick(4, 0.9)).to.be.closeTo(1, 0.01);
			expect(source.getTimeOfTick(10, 3)).to.be.closeTo(2, 0.01);
			expect(source.getTimeOfTick(12, 3)).to.be.closeTo(3, 0.01);
			expect(source.getTimeOfTick(3, 4)).to.be.closeTo(4, 0.01);
			expect(source.getTimeOfTick(5, 4)).to.be.closeTo(5, 0.01);
			source.dispose();
		});

		it("getTimeOfTick remains accurate after pause and resume", () => {
			const source = new TickSource(2);
			source.start(0).pause(1).start(2);
			// After 1s at 2 Hz, ticks = 2 when paused; resuming at t=2 means
			// tick 4 lands at t=3 (not t=4).
			expect(source.getTimeOfTick(4, 2.5)).to.be.closeTo(3, 0.001);
			expect(source.getTimeOfTick(6, 2.5)).to.be.closeTo(4, 0.001);
			source.dispose();
		});

		it("can cancel scheduled events", () => {
			const source = new TickSource(1);
			source.start(0).stop(3);
			source.setTicksAtTime(10, 2);
			source.cancel(1);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(5, 0.01);
			expect(source.getTicksAtTime(6)).to.be.closeTo(6, 0.01);
			source.dispose();
		});

		it("will recompute memoized values when events are modified", () => {
			const source = new TickSource(1);
			source.start(3).pause(4);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(1, 0.01);
			source.start(1).pause(2);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(1, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(2, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(2, 0.01);
			source.setTicksAtTime(3, 1);
			expect(source.getTicksAtTime(1)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(5, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(5, 0.01);
			source.cancel(4);
			expect(source.getTicksAtTime(1)).to.be.closeTo(3, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(5, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(6, 0.01);
			source.dispose();
		});
	});

	context("forEachTickBetween", () => {
		it("invokes a callback function when started", () => {
			const source = new TickSource(1);
			source.start(0);
			let wasCalled = false;
			source.forEachTickBetween(0, 2, () => {
				wasCalled = true;
			});
			expect(wasCalled).to.equal(true);
			source.dispose();
		});

		it("does not invoke callback when not overlapping with tick", () => {
			const source = new TickSource(1);
			source.start(0);
			let wasCalled = false;
			source.forEachTickBetween(1.1, 2, () => {
				wasCalled = true;
			});
			expect(wasCalled).to.equal(false);
			source.dispose();
		});

		it("iterates only at times when the state is 'started'", () => {
			const source = new TickSource(4);
			source.start(0.2).pause(2).start(3.5).stop(5);
			let iterations = 0;
			// paused at 7.2 ticks (t=2), so tick 8 lands 0.8 ticks (0.2s) after resume at t=3.7
			const expectedTimes = [
				1.2, 1.45, 1.7, 1.95, 3.7, 3.95, 4.2, 4.45, 4.7, 4.95,
			];
			const expectedTicks = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
			source.forEachTickBetween(1, 7, (time, ticks) => {
				expect(time).to.be.closeTo(expectedTimes[iterations], 0.001);
				expect(ticks).to.equal(expectedTicks[iterations]);
				iterations++;
			});
			expect(iterations).to.equal(expectedTimes.length);
			source.dispose();
		});

		it("can start at time = 0", () => {
			const source = new TickSource(1);
			source.start(0);
			let iterations = 0;
			source.forEachTickBetween(0, 0.1, () => {
				iterations++;
			});
			expect(iterations).to.equal(1);
			source.dispose();
		});

		it("can throw an error in the callback but still invokes all loops", () => {
			const source = new TickSource(1);
			source.start(0);
			expect(() => {
				source.forEachTickBetween(0, 3, () => {
					throw new Error("should throw");
				});
			}).throws(Error);
			source.dispose();
		});

		it("iterates once per tick", () => {
			const source = new TickSource(1);
			source.start(0.5);
			let iterations = 0;
			source.forEachTickBetween(0, 2, () => {
				iterations++;
			});
			expect(iterations).to.equal(2);
			source.dispose();
		});

		it("passes time and tick into the callback", () => {
			const source = new TickSource(2);
			source.start(0.5);
			let iterations = 0;
			const times = [0.5, 1.0, 1.5];
			source.forEachTickBetween(0, 2, (time, ticks) => {
				expect(times[ticks]).to.be.closeTo(time, 0.001);
				iterations++;
			});
			expect(iterations).to.equal(3);
			source.dispose();
		});

		it("ticks = 0 when restarted", () => {
			const source = new TickSource(1);
			source.start(0.5).stop(1).start(2);
			let iterations = 0;
			const expectedTicks = [0, 0, 1];
			const expectedTimes = [0.5, 2, 3];
			source.forEachTickBetween(0, 3.1, (time, ticks) => {
				expect(time).to.be.closeTo(expectedTimes[iterations], 0.001);
				expect(ticks).to.equal(expectedTicks[iterations]);
				iterations++;
			});
			expect(iterations).to.equal(expectedTicks.length);
			source.dispose();
		});

		it("ticks resume after pause when restarted", () => {
			const source = new TickSource(1);
			source.start(0.5).pause(2).start(3);
			let iterations = 0;
			// paused at 1.5 ticks (t=2), so tick 2 lands 0.5 ticks (0.5s) after resume at t=3.5
			const expectedTicks = [0, 1, 2];
			const expectedTimes = [0.5, 1.5, 3.5];
			source.forEachTickBetween(0, 3.6, (time, ticks) => {
				expect(time).to.be.closeTo(expectedTimes[iterations], 0.001);
				expect(ticks).to.equal(expectedTicks[iterations]);
				iterations++;
			});
			expect(iterations).to.equal(expectedTicks.length);
			source.dispose();
		});

		it("does not duplicate ticks or shift phase when pausing between whole ticks", () => {
			for (const pauseFraction of [0.25, 0.75]) {
				const source = new TickSource(10);
				// pause at 3 + pauseFraction ticks, resume 0.5s later
				const pauseTime = (3 + pauseFraction) / 10;
				const resumeTime = pauseTime + 0.5;
				const expectedTick4Time = resumeTime + (1 - pauseFraction) / 10;
				source.start(0).pause(pauseTime).start(resumeTime);

				const firedTicks: number[] = [];
				const firedTimes: number[] = [];
				source.forEachTickBetween(
					0,
					expectedTick4Time + 0.25,
					(time, tick) => {
						firedTimes.push(time);
						firedTicks.push(tick);
					}
				);

				expect(firedTicks).to.deep.equal([0, 1, 2, 3, 4, 5, 6]);
				expect(firedTimes[4]).to.be.closeTo(expectedTick4Time, 1e-6);
				expect(firedTimes[5]).to.be.closeTo(
					expectedTick4Time + 0.1,
					1e-6
				);
				source.dispose();
			}
		});

		it("handles start and stop", () => {
			const source = new TickSource(2);
			source.start(0.5).stop(2);
			let iterations = 0;
			const times = [0.5, 1.0, 1.5];
			source.forEachTickBetween(0, 3, (time, ticks) => {
				expect(times[ticks]).to.be.closeTo(time, 0.001);
				iterations++;
			});
			expect(iterations).to.equal(3);
			source.dispose();
		});

		it("visits every tick exactly once across block boundaries within epsilon of a tick", () => {
			for (const eps of [-1e-8, 0, 1e-8]) {
				const source = new TickSource(10);
				source.start(0);
				const split = 0.5 + eps; // tick 5 sits at 0.5s
				const ticks: number[] = [];
				source.forEachTickBetween(0, split, (_time, tick) =>
					ticks.push(tick)
				);
				source.forEachTickBetween(split, 1, (_time, tick) =>
					ticks.push(tick)
				);
				expect(ticks).to.deep.equal([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
				source.dispose();
			}
		});

		it("handles multiple start and stop", () => {
			const source = new TickSource(2);
			source.start(0.5).stop(2).start(2.5).stop(4.1);
			let iterations = 0;
			const times = [0.5, 1.0, 1.5, 2.5, 3, 3.5, 4];
			source.forEachTickBetween(0, 10, (time) => {
				expect(times[iterations]).to.be.closeTo(time, 0.001);
				iterations++;
			});
			expect(iterations).to.equal(times.length);
			source.dispose();
		});

		it("works with a frequency ramp", () => {
			const source = new TickSource(1);
			source.frequency.setValueAtTime(1, 0);
			source.frequency.linearRampToValueAtTime(4, 1);
			source.start(0.5);
			let iterations = 0;
			const times = [0.5, 0.833, 1.094, 1.344, 1.594, 1.844];
			source.forEachTickBetween(0, 2, (time, ticks) => {
				expect(time).to.be.closeTo(times[ticks], 0.001);
				iterations++;
			});
			expect(iterations).to.equal(times.length);
			source.dispose();
		});

		it("can start with a tick offset", () => {
			const source = new TickSource(10);
			source.start(0.5, 5);
			let iterations = 0;
			source.forEachTickBetween(0, 2, (time, ticks) => {
				expect(ticks).to.be.gte(5);
				iterations++;
			});
			expect(iterations).to.equal(15);
			source.dispose();
		});

		it("can handle multiple starts with tick offsets", () => {
			const source = new TickSource(1);
			source.start(0.5, 10).stop(2).start(3, 1);
			let iterations = 0;
			const expectedTimes = [0.5, 1.5, 3];
			const expectedTicks = [10, 11, 1];
			source.forEachTickBetween(0, 4, (time, ticks) => {
				expect(time).to.be.closeTo(expectedTimes[iterations], 0.001);
				expect(ticks).to.equal(expectedTicks[iterations]);
				iterations++;
			});
			expect(iterations).to.equal(expectedTicks.length);
			source.dispose();
		});

		it("can set ticks after start", () => {
			const source = new TickSource(1);
			source.start(0.4, 3);
			source.setTicksAtTime(1, 1.4);
			source.setTicksAtTime(10, 3);
			let iterations = 0;
			const expectedTicks = [3, 1, 2, 10];
			source.forEachTickBetween(0, 4, (time, ticks) => {
				expect(ticks).to.equal(expectedTicks[iterations]);
				iterations++;
			});
			expect(iterations).to.equal(expectedTicks.length);
			source.dispose();
		});

		it("can pass in the frequency", () => {
			const source = new TickSource(20);
			source.start(0.5);
			let iterations = 0;
			let lastTime = 0.5;
			source.forEachTickBetween(0.51, 2.01, (time) => {
				expect(time - lastTime).to.be.closeTo(0.05, 0.001);
				lastTime = time;
				iterations++;
			});
			expect(iterations).to.equal(30);
			source.dispose();
		});

		it("can iterate from later in the timeline", () => {
			const source = new TickSource(1);
			source.start(0.2);
			let iterations = 0;
			source.forEachTickBetween(100, 101, (time, ticks) => {
				expect(ticks).to.equal(100);
				expect(time).to.be.closeTo(100.2, 0.001);
				iterations++;
			});
			expect(iterations).to.equal(1);
			source.dispose();
		});

		it("always increments by 1 at a fixed rate", () => {
			const source = new TickSource(960);
			source.start(0);
			let previousTick = -1;
			let previousTime = -1;
			source.forEachTickBetween(1000, 1010, (time, ticks) => {
				expect(time).to.be.gt(previousTime);
				if (previousTick !== -1) {
					expect(ticks - previousTick).to.equal(1);
				}
				previousTick = ticks;
				previousTime = time;
			});
			source.dispose();
		});

		it("always increments by 1 when linearly changing rate", () => {
			const source = new TickSource(200);
			source.frequency.setValueAtTime(200, 0);
			source.frequency.linearRampToValueAtTime(1000, 100);
			source.start(10);
			let previousTick = -1;
			let previousTime = -1;
			source.forEachTickBetween(10, 30, (time, ticks) => {
				expect(time).to.be.gt(previousTime);
				expect(ticks - previousTick).to.equal(1);
				previousTick = ticks;
				previousTime = time;
			});
			source.dispose();
		});

		it("always increments by 1 when setting values", () => {
			const source = new TickSource(200);
			source.frequency.setValueAtTime(300, 0);
			source.frequency.setValueAtTime(3, 0.1);
			source.frequency.setValueAtTime(100, 0.2);
			source.frequency.setValueAtTime(10, 0.3);
			source.frequency.setValueAtTime(1000, 0.4);
			source.frequency.setValueAtTime(1, 0.5);
			source.frequency.setValueAtTime(50, 0.6);
			source.start(0);
			let previousTick = -1;
			let previousTime = -1;
			source.forEachTickBetween(0, 10, (time, ticks) => {
				expect(time).to.be.gt(previousTime);
				expect(ticks - previousTick).to.equal(1);
				previousTick = ticks;
				previousTime = time;
			});
			source.dispose();
		});

		it("does not fire duplicate ticks across consecutive windows at a tick boundary", () => {
			// Reproduces the double-trigger bug from issues #1080/#1098/#1175.
			// At 400 ticks/sec (equivalent to BPM=125, PPQ=192), tick 7680 falls
			// at exactly t=19.2s.
			const source = new TickSource(400);
			source.start(0);

			const firedTicks: number[] = [];
			// Window 1 ends just above the tick-7680 boundary
			source.forEachTickBetween(
				19.19709750566994,
				19.20000000000101,
				(_, tick) => firedTicks.push(tick)
			);
			// Window 2 starts at exactly that same boundary
			source.forEachTickBetween(
				19.20000000000101,
				19.202902494332076,
				(_, tick) => firedTicks.push(tick)
			);

			const occurrences = firedTicks.filter((t) => t === 7680).length;
			expect(occurrences).to.equal(
				1,
				`tick 7680 should fire exactly once, but fired ${occurrences} times`
			);
			source.dispose();
		});

		it("fires every tick exactly once across many consecutive windows", () => {
			// At 2 Hz, ticks fall at 0, 0.5, 1.0, 1.5, 2.0.
			// Window boundaries are placed just above each tick time (tick + eps)
			// so every tick lands right at the end of one window and the start of the next.
			const source = new TickSource(2);
			source.start(0);

			const tickCount = new Map<number, number>();
			const record = (_: number, tick: number) => {
				tickCount.set(tick, (tickCount.get(tick) ?? 0) + 1);
			};

			// Non-overlapping consecutive windows whose boundaries sit just above
			// the tick times (0, 0.5, 1.0, 1.5, 2.0).
			const eps = 1e-10;
			source.forEachTickBetween(0, 0.5 + eps, record); // tick 0 (at 0.0) and tick 1 (at 0.5)
			source.forEachTickBetween(0.5 + eps, 1.0 + eps, record); // tick 2 (at 1.0)
			source.forEachTickBetween(1.0 + eps, 1.5 + eps, record); // tick 3 (at 1.5)
			source.forEachTickBetween(1.5 + eps, 2.0 + eps, record); // tick 4 (at 2.0)
			source.forEachTickBetween(2.0 + eps, 2.5, record); // tick 5 (at 2.5, not included)

			for (const [tick, count] of tickCount) {
				expect(count).to.equal(
					1,
					`tick ${tick} fired ${count} times instead of once`
				);
			}
			source.dispose();
		});

		it("does not skip the boundary tick when started between ticks (#1500)", () => {
			const block = 128 / 48000;
			const source = new TickSource(384);
			const start = 2 * block + 0.12;
			source.start(start);
			const fired: number[] = [];
			const boundary = (2 + 70) * block + 0.1;
			source.forEachTickBetween(start, boundary, (_, tick) =>
				fired.push(tick)
			);
			source.forEachTickBetween(boundary, boundary + 0.05, (_, tick) =>
				fired.push(tick)
			);
			expect(fired).to.include(
				64,
				"tick 64 at the window boundary was skipped"
			);
			source.dispose();
		});

		it("iterates from an offset which is set a rounding error before a restart", () => {
			const source = new TickSource(2);
			source.start(0).stop(0.74).start(0.74);
			source.setTicksAtTime(10.5, 0.7399999999999999);
			const fired: number[] = [];
			source.forEachTickBetween(0.7, 1.8, (_, tick) => fired.push(tick));
			expect(fired).to.deep.equal([10.5, 11, 12]);

			// also when the range begins at the restart
			fired.length = 0;
			source.forEachTickBetween(0.74, 1.8, (_, tick) => fired.push(tick));
			expect(fired).to.deep.equal([10.5, 11, 12]);
			source.dispose();
		});

		it("does not skip the first tick when started just after an offset", () => {
			for (const gap of [1e-9, 1e-8, 1e-7, 9e-7, 2e-6]) {
				const source = new TickSource(384);
				source.start(0).stop(0.5);
				source.setTicksAtTime(10, 0.5);
				source.start(0.5 + gap);
				const fired: number[] = [];
				source.forEachTickBetween(0.5, 0.507, (_, tick) =>
					fired.push(tick)
				);
				expect(fired).to.deep.equal([10, 11, 12], `gap of ${gap}`);
				source.dispose();
			}
		});

		it("realigns to an offset which the callback sets a rounding error before a restart", () => {
			const source = new TickSource(2);
			source.start(0).stop(0.74).start(0.74);
			const fired: number[] = [];
			source.forEachTickBetween(0.74, 1.8, (_, tick) => {
				fired.push(tick);
				if (fired.length === 1) {
					source.setTicksAtTime(10.5, 0.7399999999999999);
				}
			});
			expect(fired).to.deep.equal([0, 11, 12]);
			source.dispose();
		});

		it("does not fire a tick twice when started more than half a tick past an integer tick (#1500)", () => {
			const source = new TickSource(2);
			const start = 0.35;
			source.start(start);
			const tickCount = new Map<number, number>();
			const record = (_: number, tick: number) => {
				tickCount.set(tick, (tickCount.get(tick) ?? 0) + 1);
			};
			const eps = 1e-10;
			let windowStart = start;
			for (let n = 1; n <= 8; n++) {
				const windowEnd = start + n * 0.5 + eps;
				source.forEachTickBetween(windowStart, windowEnd, record);
				windowStart = windowEnd;
			}
			for (const [tick, count] of tickCount) {
				expect(count).to.equal(
					1,
					`tick ${tick} fired ${count} times instead of once`
				);
			}
			source.dispose();
		});

		it("stops iterating when stop() or pause() is called inside the callback", () => {
			const stoppedTicks: number[] = [];
			const stopSource = new TickSource(100);
			stopSource.start(0);
			stopSource.forEachTickBetween(0, 0.2, (time, tick) => {
				stoppedTicks.push(tick);
				if (tick === 2) {
					stopSource.stop(time);
				}
			});
			expect(stoppedTicks).to.deep.equal([0, 1, 2]);
			stopSource.dispose();

			const pausedTicks: number[] = [];
			const pauseSource = new TickSource(100);
			pauseSource.start(0);
			pauseSource.forEachTickBetween(0, 0.2, (time, tick) => {
				pausedTicks.push(tick);
				if (tick === 2) {
					pauseSource.pause(time);
				}
			});
			expect(pausedTicks).to.deep.equal([0, 1, 2]);
			pauseSource.dispose();
		});

		it("updates remaining ticks when frequency changes inside the callback", () => {
			// Speed up from 10 Hz to 40 Hz at tick 1 inside a [0, 0.2) window:
			// tick 0 at 0.0, tick 1 at 0.1, then every 0.025s -> 0.125, 0.15, 0.175
			const fastSource = new TickSource(10);
			fastSource.start(0);
			const fastTimes: number[] = [];
			fastSource.forEachTickBetween(0, 0.2, (time, tick) => {
				fastTimes.push(time);
				if (tick === 1) {
					fastSource.frequency.setValueAtTime(40, time);
				}
			});
			expect(fastTimes.length).to.equal(5);
			expect(fastTimes[2]).to.be.closeTo(0.125, 1e-6);
			expect(fastTimes[4]).to.be.closeTo(0.175, 1e-6);
			fastSource.dispose();

			// Slow down from 40 Hz to 10 Hz at tick 1 across two frames: no double-fire
			const slowSource = new TickSource(40);
			slowSource.start(0);
			const slowTicks: number[] = [];
			const record = (time: number, tick: number) => {
				slowTicks.push(tick);
				if (tick === 1) {
					slowSource.frequency.setValueAtTime(10, time);
				}
			};
			slowSource.forEachTickBetween(0, 0.1, record);
			slowSource.forEachTickBetween(0.1, 0.2, record);
			expect(slowTicks).to.deep.equal([0, 1, 2]);
			slowSource.dispose();
		});
	});

	context("Seconds", () => {
		it("get the elapsed time in seconds", () => {
			return Offline(() => {
				const source = new TickSource(1).start(0);
				return (time) => {
					expect(source.seconds).to.be.closeTo(time, 0.01);
				};
			}, 2);
		});

		it("seconds is 0 before starting", () => {
			const source = new TickSource(1);
			expect(source.seconds).to.be.closeTo(0, 0.001);
			source.dispose();
		});

		it("can set the seconds", () => {
			const source = new TickSource(1);
			expect(source.seconds).to.be.closeTo(0, 0.001);
			source.dispose();
		});

		it("seconds pauses at last second count", () => {
			const source = new TickSource(1);
			source.start(0).pause(1);
			expect(source.getSecondsAtTime(0)).to.be.closeTo(0, 0.001);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(1, 0.001);
			expect(source.getSecondsAtTime(2)).to.be.closeTo(1, 0.001);
			source.dispose();
		});

		it("can handle multiple pauses", () => {
			const source = new TickSource(1);
			source.start(0).pause(1).start(2).pause(3).start(4).stop(6);
			expect(source.getSecondsAtTime(0)).to.be.closeTo(0, 0.001);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(1, 0.001);
			expect(source.getSecondsAtTime(2)).to.be.closeTo(1, 0.001);
			expect(source.getSecondsAtTime(2.5)).to.be.closeTo(1.5, 0.001);
			expect(source.getSecondsAtTime(3)).to.be.closeTo(2, 0.001);
			expect(source.getSecondsAtTime(4.5)).to.be.closeTo(2.5, 0.001);
			expect(source.getSecondsAtTime(5)).to.be.closeTo(3, 0.001);
			expect(source.getSecondsAtTime(6)).to.be.closeTo(0, 0.001);
			source.dispose();
		});

		it("get the elapsed time in seconds when starting in the future", () => {
			return Offline(() => {
				const source = new TickSource(1).start(0.1);
				return (time) => {
					if (time < 0.1) {
						expect(source.seconds).to.be.closeTo(0, 0.001);
					} else {
						expect(source.seconds).to.be.closeTo(time - 0.1, 0.01);
					}
				};
			}, 2);
		});

		it("handles multiple starts and stops", () => {
			const source = new TickSource(1)
				.start(0)
				.stop(0.5)
				.start(1)
				.stop(1.5);
			expect(source.getSecondsAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(0.4)).to.be.closeTo(0.4, 0.01);
			expect(source.getSecondsAtTime(0.5)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(0.9)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(1.4)).to.be.closeTo(0.4, 0.01);
			expect(source.getSecondsAtTime(1.5)).to.be.closeTo(0, 0.01);
			source.dispose();
		});

		it("will recompute memoized values when events are modified", () => {
			const source = new TickSource(1);
			source.start(3).pause(4);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(3)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(4)).to.be.closeTo(1, 0.01);
			expect(source.getSecondsAtTime(5)).to.be.closeTo(1, 0.01);
			source.start(1).pause(2);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(2)).to.be.closeTo(1, 0.01);
			expect(source.getSecondsAtTime(3)).to.be.closeTo(1, 0.01);
			expect(source.getSecondsAtTime(4)).to.be.closeTo(2, 0.01);
			expect(source.getSecondsAtTime(5)).to.be.closeTo(2, 0.01);
			source.cancel(4);
			expect(source.getSecondsAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getSecondsAtTime(2)).to.be.closeTo(1, 0.01);
			expect(source.getSecondsAtTime(3)).to.be.closeTo(1, 0.01);
			expect(source.getSecondsAtTime(4)).to.be.closeTo(2, 0.01);
			expect(source.getSecondsAtTime(5)).to.be.closeTo(3, 0.01);
			source.dispose();
		});
	});

	context("Frequency", () => {
		it("can automate frequency with setValueAtTime", () => {
			const source = new TickSource(1);
			source.start(0).stop(0.3).start(0.4).stop(0.5).start(0.6);
			source.frequency.setValueAtTime(2, 0.3);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.1)).to.be.closeTo(0.1, 0.01);
			expect(source.getTicksAtTime(0.2)).to.be.closeTo(0.2, 0.01);
			expect(source.getTicksAtTime(0.3)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.4)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.45)).to.be.closeTo(0.1, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.6)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.7)).to.be.closeTo(0.2, 0.01);
			expect(source.getTicksAtTime(0.8)).to.be.closeTo(0.4, 0.01);
			source.dispose();
		});

		it("can automate frequency with linearRampToValueAtTime", () => {
			const source = new TickSource(1);
			source.start(0).stop(1).start(2);
			source.frequency.linearRampToValueAtTime(2, 2);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(0.56, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(2, 0.01);
			source.dispose();
		});

		it("can automate frequency with exponentialRampToValueAtTime", () => {
			const source = new TickSource(1);
			source.start(0).stop(1).start(2).stop(5);
			source.frequency.exponentialRampToValueAtTime(4, 2);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(0.6, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(4, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(8, 0.01);
			source.dispose();
		});

		it("can automate frequency with setTargetAtTime", () => {
			const source = new TickSource(1);
			source.start(0).stop(1).start(2).stop(5);
			source.frequency.setTargetAtTime(2, 1, 0.5);
			expect(source.getTicksAtTime(0)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(0.5)).to.be.closeTo(0.5, 0.01);
			expect(source.getTicksAtTime(1)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(2)).to.be.closeTo(0, 0.01);
			expect(source.getTicksAtTime(3)).to.be.closeTo(1.86, 0.01);
			expect(source.getTicksAtTime(4)).to.be.closeTo(3.73, 0.01);
			expect(source.getTicksAtTime(5)).to.be.closeTo(0, 0.01);
			source.dispose();
		});
	});
});
