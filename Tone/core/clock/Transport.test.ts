// importing for side affects
import "../context/Destination.js";

import { expect } from "chai";

import { warns } from "../../../test/helper/Basic.js";
import {
	atTime,
	holdClock,
	Offline,
	whenBetween,
} from "../../../test/helper/Offline.js";
import { Synth } from "../../instrument/Synth.js";
import { Signal } from "../../signal/Signal.js";
import { Ticks } from "../type/Ticks.js";
import { Time } from "../type/Time.js";
import { TransportTime } from "../type/TransportTime.js";
import { noOp } from "../util/Interface.js";
import { TransportInstance } from "./Transport.js";

describe("Transport", () => {
	context("BPM and timeSignature", () => {
		it("can get and set bpm", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.bpm.value = 125;
				expect(transport.bpm.value).to.be.closeTo(125, 0.001);
				transport.bpm.value = 120;
				expect(transport.bpm.value).to.equal(120);
			});
		});

		it("can get and set timeSignature as both an array or number", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.timeSignature = [6, 8];
				expect(transport.timeSignature).to.equal(3);
				transport.timeSignature = 5;
				expect(transport.timeSignature).to.equal(5);
			});
		});

		it("can get and set timeSignature as both an array or number", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.timeSignature = [6, 8];
				expect(transport.timeSignature).to.equal(3);
				transport.timeSignature = 5;
				expect(transport.timeSignature).to.equal(5);
			});
		});
	});

	context("looping", () => {
		it("can get and set loop points", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.loopStart = 0.2;
				transport.loopEnd = 0.4;
				expect(transport.loopStart).to.be.closeTo(0.2, 0.01);
				expect(transport.loopEnd).to.be.closeTo(0.4, 0.01);
				transport.setLoopPoints(0, "1m");
				expect(transport.loopStart).to.be.closeTo(0, 0.01);
				expect(transport.loopEnd).to.be.closeTo(
					transport.toSeconds("1m"),
					0.01
				);
			});
		});

		it("can loop events scheduled on the transport", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.schedule((time) => {
					invocations++;
				}, 0);
				transport.setLoopPoints(0, 0.1).start(0);
				transport.loop = true;
			}, 0.41);
			expect(invocations).to.equal(5);
		});

		it("does not double-fire events when looping many times", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.schedule(() => {
					invocations++;
				}, 0);
				transport.setLoopPoints(0, 1).start(0);
				transport.loop = true;
			}, 120.1);
			// Should fire exactly 121 times: at t=0,1,2,...,120
			expect(invocations).to.equal(121);
		});

		it("jumps to the loopStart after the loopEnd point", async () => {
			let looped = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("loop", () => {
					looped = true;
				});
				transport.loop = true;
				transport.loopEnd = 1;
				transport.seconds = 2;
				transport.start();
			}, 0.4);
			expect(looped).to.equal(true);
		});

		it("loops at loopEnd when it converts to just over a whole tick", async () => {
			// at 67 bpm, "1:2:0" converts to 1152.0000000000002 ticks
			let invokedAtLoopEnd = false;
			let loops = 0;
			await Offline(({ transport }) => {
				transport.bpm.value = 67;
				transport.loop = true;
				transport.loopEnd = "1:2:0";
				transport.on("loop", () => loops++);
				transport.schedule(() => {
					invokedAtLoopEnd = true;
				}, "1:2:0");
				transport.start(0);
			}, 5.5);
			expect(loops).to.equal(1);
			expect(invokedAtLoopEnd).to.equal(false);
		});

		it("does not trigger events scheduled at loopEnd between bars 11 and 12 at 110 bpm (#1000)", async () => {
			let loopStartCalls = 0;
			let loopEndCalls = 0;
			await Offline(({ transport }) => {
				transport.bpm.value = 110;
				transport.loop = true;
				transport.loopStart = "11:0:0";
				transport.loopEnd = "12:0:0";
				transport.schedule(() => loopStartCalls++, "11:0:0");
				transport.schedule(() => loopEndCalls++, "12:0:0");
				transport.start(0, "11:0:0");
			}, 3);
			expect(loopStartCalls).to.equal(2);
			expect(loopEndCalls).to.equal(0);
		});
	});

	context("nextSubdivision", () => {
		it("returns 0 if the transports not started", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.nextSubdivision()).to.equal(0);
			});
		});

		it("can get the next subdivision of the transport", async () => {
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0);
				return (time) => {
					whenBetween(time, 0.05, 0.07, () => {
						expect(transport.nextSubdivision(0.5)).to.be.closeTo(
							0.5,
							0.01
						);
						expect(transport.nextSubdivision(0.04)).to.be.closeTo(
							0.08,
							0.01
						);
						expect(transport.nextSubdivision(2)).to.be.closeTo(
							2,
							0.01
						);
					});
					whenBetween(time, 0.09, 0.1, () => {
						expect(transport.nextSubdivision(0.04)).to.be.closeTo(
							0.12,
							0.01
						);
						expect(transport.nextSubdivision("8n")).to.be.closeTo(
							0.25,
							0.01
						);
					});
				};
			}, 0.1);
		});

		it("advances consistently when position is within epsilon of a subdivision boundary", async () => {
			await Offline(({ transport }) => {
				// 120 BPM, 192 PPQ = 384 ticks/s; one "4n" is 192 ticks (0.5s)
				transport.start(0, (192 - 1e-7) / 384);
				expect(transport.nextSubdivision("4n")).to.be.closeTo(
					0.5,
					1e-4
				);
				transport.stop(0).start(0, (192 + 1e-7) / 384);
				expect(transport.nextSubdivision("4n")).to.be.closeTo(
					0.5,
					1e-4
				);
				transport.stop(0).start(0, 191 / 384);
				expect(transport.nextSubdivision("4n")).to.be.closeTo(
					1 / 384,
					1e-4
				);
			}, 0.1);
		});
	});

	context("PPQ", () => {
		it("can get and set pulses per quarter", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.PPQ = 96;
				expect(transport.PPQ).to.equal(96);
			});
		});

		it("schedules a quarter note at the same time with a different PPQ", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.PPQ = 1;
				const id = transport.schedule((time) => {
					expect(time).to.be.closeTo(transport.toSeconds("4n"), 0.1);
					transport.clear(id);
				}, "4n");
				transport.start();
			});
		});

		it("invokes the right number of ticks with a different PPQ", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.bpm.value = 120;
				const ppq = 20;
				transport.PPQ = ppq;
				transport.start();

				return (time) => {
					if (time > 0.5) {
						expect(transport.ticks).to.be.within(ppq, ppq * 1.2);
					}
				};
			}, 0.55);
		});
	});

	context("position", () => {
		it("can jump to a specific tick number", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.ticks = 200;
				expect(transport.ticks).to.equal(200);
				transport.start(0);
				let tested = false;
				return () => {
					if (!tested) {
						expect(transport.ticks).to.at.least(200);
						tested = true;
					}
				};
			}, 0.1);
		});

		it("can get the current position in BarsBeatsSixteenths", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.position).to.equal("0:0:0");
				transport.start(0);
				return atTime(0.05, () => {
					expect(transport.position).to.not.equal("0:0:0");
				});
			}, 0.1);
		});

		it("can get the current position in seconds", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.seconds).to.equal(0);
				transport.start(0.05);
				return (time) => {
					if (time > 0.05) {
						expect(transport.seconds).to.be.closeTo(
							time - 0.05,
							0.01
						);
					}
				};
			}, 0.1);
		});

		it("can get the current position in seconds during a bpm ramp", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.seconds).to.equal(0);
				transport.start(0.05);
				transport.bpm.linearRampTo(60, 0.5, 0.5);
				return (time) => {
					if (time > 0.05) {
						expect(transport.seconds).to.be.closeTo(
							time - 0.05,
							0.01
						);
					}
				};
			}, 0.7);
		});

		it("continues invoking scheduled callbacks when a bpm ramp restarts at its end time", async () => {
			let count = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.bpm.setValueAtTime(60, 0);
				transport.bpm.linearRampToValueAtTime(120, 2);
				transport.bpm.setValueAtTime(60, 2);
				transport.bpm.linearRampToValueAtTime(120, 4);
				transport.scheduleRepeat(
					() => {
						count++;
					},
					"16n",
					0
				);
				transport.start(0);
			}, 3.5);
			expect(count).to.equal(21);
		});

		it("can set the current position in seconds", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.seconds).to.equal(0);
				transport.seconds = 3;
				expect(transport.seconds).to.be.closeTo(3, 0.01);
			});
		});

		it("can schedule the current seconds position", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start();

				let scheduled = false;

				return (time) => {
					if (time > 0.5 && !scheduled) {
						scheduled = true;
						transport.setSecondsAtTime(3, 0.5);
					}

					whenBetween(time, 0, 0.5, () => {
						expect(transport.seconds).to.be.closeTo(time, 0.01);
					});

					whenBetween(time, 0.5, 1, () => {
						expect(transport.seconds).to.be.closeTo(
							2.5 + time,
							0.01
						);
					});
				};
			}, 1);
		});

		it("can set the current position in BarsBeatsSixteenths", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				expect(transport.position).to.equal("0:0:0");
				transport.position = "3:0";
				expect(transport.position).to.equal("3:0:0");
				transport.position = "0:0";
				expect(transport.position).to.equal("0:0:0");
			});
		});

		it("can get the progress of the loop", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.setLoopPoints(0, "1m").start();
				transport.loop = true;
				expect(transport.progress).to.be.equal(0);
				transport.position = "2n";
				expect(transport.progress).to.be.closeTo(0.5, 0.001);
				transport.position =
					Time("2n").valueOf() + Time("4n").valueOf();
				expect(transport.progress).to.be.closeTo(0.75, 0.001);
			});
		});

		it("progress is always 0 when not looping", () => {
			return Offline(({ transport }) => {
				transport.loop = false;
				transport.start();
				return atTime(0.1, () => {
					expect(transport.progress).to.be.equal(0);
				});
			}, 0.2);
		});

		it("invokes the first callback time when the scheduled time is a non-integer tick time", async () => {
			let wasCalled = false;
			await Offline(({ transport }) => {
				// choose a value which is not cleanly representable as ticks
				const problemValue = Time(100, "i").toSeconds() + 0.01;
				transport.seconds = problemValue;
				transport.schedule(() => {
					wasCalled = true;
				}, problemValue);
				transport.start();
			}, 0.2);
			expect(wasCalled).to.be.true;
		});

		it("setting the same ticks value twice does not emit twice", async () => {
			await Offline(({ transport }) => {
				let callCount = 0;
				transport.on("ticks", () => {
					callCount++;
				});
				transport.ticks = 100;
				expect(transport.ticks).to.equal(100);
				expect(callCount).to.equal(1);

				// set it to the same value again has no change
				transport.ticks = 100;
				expect(callCount).to.equal(1);
			}, 0.1);
		});

		it("setting seconds or position on a tick boundary lands on that tick", async () => {
			await Offline(({ transport }) => {
				transport.bpm.value = 90;
				// 7 eighth-note triplets is 448 ticks, but in seconds it
				// converts back to 447.99999999999994 ticks
				const seconds = Time("8t").toSeconds() * 7;
				transport.seconds = seconds;
				expect(transport.ticks).to.equal(448);
				transport.ticks = 0;
				transport.position = seconds;
				expect(transport.ticks).to.equal(448);
			}, 0.1);
		});

		it("invokes an event scheduled on the tick boundary it seeks to", async () => {
			let wasCalled = false;
			await Offline(({ transport }) => {
				transport.bpm.value = 90;
				const seconds = Time("8t").toSeconds() * 7;
				transport.seconds = seconds;
				transport.schedule((time) => {
					expect(time).to.be.at.least(0);
					wasCalled = true;
				}, seconds);
				transport.start();
			}, 0.2);
			expect(wasCalled).to.be.true;
		});
	});

	context("state", () => {
		it("can start, pause, and restart", async () => {
			const buffer = await Offline(({ transport }) => {
				transport.start(0).pause(0.2).start(0.4);

				const pulse = new Signal(0).toDestination();

				transport.schedule((time) => {
					pulse.setValueAtTime(1, time);
					pulse.setValueAtTime(0, time + 0.1);
				}, 0);

				transport.schedule((time) => {
					pulse.setValueAtTime(1, time);
					pulse.setValueAtTime(0, time + 0.1);
				}, 0.3);

				return (time) => {
					whenBetween(time, 0, 0.2, () => {
						expect(transport.state).to.equal("started");
					});

					whenBetween(time, 0.2, 0.4, () => {
						expect(transport.state).to.equal("paused");
					});

					whenBetween(time, 0.4, Infinity, () => {
						expect(transport.state).to.equal("started");
					});
				};
			}, 0.6);
			buffer.forEach((sample, time) => {
				whenBetween(time, 0, 0.01, () => {
					expect(sample).to.equal(1);
				});
				whenBetween(time, 0.1, 0.11, () => {
					expect(sample).to.equal(0);
				});
				whenBetween(time, 0.502, 0.51, () => {
					expect(sample).to.equal(1);
				});
			});
		});
	});

	context("ticks", () => {
		it("resets ticks on stop but not on pause", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0).pause(0.1).stop(0.2);
				expect(transport.getTicksAtTime(0)).to.be.equal(
					Math.floor(transport.PPQ * 0)
				);
				expect(transport.getTicksAtTime(0.05)).to.be.closeTo(
					Math.floor(transport.PPQ * 0.1),
					0.5
				);
				expect(transport.getTicksAtTime(0.1)).to.be.closeTo(
					Math.floor(transport.PPQ * 0.2),
					0.5
				);
				expect(transport.getTicksAtTime(0.15)).to.be.closeTo(
					Math.floor(transport.PPQ * 0.2),
					0.5
				);
				expect(transport.getTicksAtTime(0.2)).to.be.equal(0);
			}, 0.3);
		});

		it("tracks ticks after start", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.bpm.value = 120;
				const ppq = transport.PPQ;
				transport.start();

				return (time) => {
					if (time > 0.5) {
						expect(transport.ticks).to.at.least(ppq);
					}
				};
			}, 0.6);
		});

		it("can start with a tick offset", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0, "200i");

				return (time) => {
					if (time < 0.01) {
						expect(transport.ticks).to.at.least(200);
					}
				};
			}, 0.1);
		});

		it("can toggle the state of the transport", async () => {
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.toggle(0);
				transport.toggle(0.2);

				return (time) => {
					whenBetween(time, 0, 0.2, () => {
						expect(transport.state).to.equal("started");
					});

					whenBetween(time, 0.2, Infinity, () => {
						expect(transport.state).to.equal("stopped");
					});
				};
			}, 0.1);
		});

		it("tracks ticks correctly with a different PPQ and BPM", async () => {
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.PPQ = 96;
				transport.bpm.value = 90;
				transport.start();

				return (time) => {
					if (time > 0.5) {
						expect(transport.ticks).to.at.least(72);
					}
				};
			}, 0.6);
		});

		it("can set the ticks while started", async () => {
			let invocations = 0;
			const times = [0, 1.5];
			await Offline(({ transport }) => {
				transport.PPQ = 1;
				transport.schedule((time) => {
					expect(time).to.be.closeTo(times[invocations], 0.01);
					invocations++;
				}, 0);
				transport.start(0);
				return atTime(1.1, () => {
					transport.ticks = 0;
				});
			}, 2.5);
			expect(invocations).to.equal(2);
		});

		it("can schedule the ticks", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start();

				let scheduled = false;

				return (time) => {
					if (time > 0.5 && !scheduled) {
						scheduled = true;
						transport.setTicksAtTime(0, 0.5);
					}

					whenBetween(time, 0, 0.5, () => {
						expect(transport.ticks).to.be.closeTo(
							transport.toTicks(time),
							1
						);
					});

					whenBetween(time, 0.5, 1, () => {
						expect(transport.ticks).to.be.closeTo(
							transport.toTicks(time - 0.5),
							1
						);
					});
				};
			}, 1);
		});
	});

	context("schedule", () => {
		for (const tick of [1000.25, 1000.5, 1000.75, 1000.99]) {
			it(`fires once at the start time when starting at tick ${tick}`, async () => {
				const times: number[] = [];
				await Offline((context) => {
					const transport = new TransportInstance({ context });
					const offset = tick / 384; // 120 BPM, 192 PPQ
					transport.schedule((time) => times.push(time), offset);
					transport.start(0.01, offset);
				}, 0.03);
				expect(times).to.have.length(1);
				expect(times[0]).to.be.closeTo(0.01, 1e-8);
			});
		}

		it("skips earlier events and keeps the next tick aligned", async () => {
			const times: number[] = [];
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				for (const tick of [10.25, 10.875, 11]) {
					transport.schedule((time) => times.push(time), tick / 384);
				}
				transport.start(0, 10.75 / 384);
			}, 0.02);
			expect(times).to.have.length(2);
			expect(times[0]).to.be.closeTo(0.125 / 384, 1e-8);
			expect(times[1]).to.be.closeTo(0.25 / 384, 1e-8);
		});

		it("fires once when starting at a float-drifted tick boundary or fractional offset at 90 bpm", async () => {
			const boundaryTimes: number[] = [];
			await Offline(({ transport }) => {
				transport.bpm.value = 90;
				const offset = Time("8t").toSeconds() * 7; // 447.99999999999994 ticks
				transport.schedule((time) => boundaryTimes.push(time), offset);
				transport.start(0.01, offset);
			}, 0.05);
			expect(boundaryTimes).to.have.length(1);
			expect(boundaryTimes[0]).to.be.closeTo(0.01, 1e-6);

			const fractionalTimes: number[] = [];
			await Offline(({ transport }) => {
				transport.bpm.value = 90;
				transport.schedule((time) => fractionalTimes.push(time), 0.7);
				transport.start(0.01, 0.7);
			}, 0.05);
			expect(fractionalTimes).to.have.length(1);
			expect(fractionalTimes[0]).to.be.closeTo(0.01, 1e-6);
		});

		it("stays aligned to whole ticks after looping back to a fractional loopStart", async () => {
			const events: Array<{ tick: number; time: number }> = [];
			await Offline(({ transport }) => {
				transport.loop = true;
				transport.loopStart = 10.75 / 384;
				transport.loopEnd = 20 / 384;
				for (const tick of [10.25, 10.875, 11]) {
					transport.schedule(
						(time) => events.push({ tick, time }),
						tick / 384
					);
				}
				transport.start(0);
			}, 25 / 384);
			// First pass fires all 3 (10.25, 10.875, 11); after looping at tick 20
			// back to 10.75, 10.25 is skipped while 10.875 and 11 fire at 20.125 and 20.25.
			expect(events.map((e) => e.tick)).to.deep.equal([
				10.25, 10.875, 11, 10.875, 11,
			]);
			expect(events[3].time).to.be.closeTo(20.125 / 384, 1e-8);
			expect(events[4].time).to.be.closeTo(20.25 / 384, 1e-8);
		});

		it("can schedule an event on the timeline", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.schedule(() => {}, 0);
				expect(eventID).to.be.a("number");
			});
		});

		it("scheduled event gets invoked with the time of the event", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				transport.schedule((time) => {
					expect(time).to.be.closeTo(startTime, 0.01);
					wasCalled = true;
				}, 0);
				transport.start(startTime);
			}, 0.2);
			expect(wasCalled).to.equal(true);
		});

		it("can schedule events with TransportTime", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eighth = transport.toSeconds("8n");
				transport.schedule((time) => {
					expect(time).to.be.closeTo(startTime + eighth, 0.01);
					wasCalled = true;
				}, TransportTime("8n"));
				transport.start(startTime);
			}, 0.5);
			expect(wasCalled).to.be.true;
		});

		it("can clear a scheduled event", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.schedule(() => {
					throw new Error("should not call this function");
				}, 0);
				transport.clear(eventID);
				transport.start();
			});
		});

		it("can cancel the timeline of scheduled object", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.schedule(() => {
					throw new Error("should not call this");
				}, 0);
				transport.cancel(0);
				transport.start(0);
			});
		});

		it("can cancel the timeline of scheduleOnce object", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.scheduleOnce(() => {
					throw new Error("should not call this");
				}, 0);
				transport.cancel(0);
				transport.start(0);
			});
		});

		it("cancels scheduled and scheduleOnce events at or after a fractional tick", async () => {
			const fired: number[] = [];
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				// 120 BPM, 192 PPQ = 384 ticks/s; 0.1s is 38.4 ticks.
				// Schedule out of sub-tick order within tick 38 to verify
				// filtering does not depend on insertion order.
				transport.schedule(() => fired.push(39), 39 / 384);
				transport.schedule(() => fired.push(38.8), 38.8 / 384);
				transport.scheduleOnce(() => fired.push(38.4), 0.1);
				transport.schedule(() => fired.push(38.4), 0.1);
				transport.scheduleOnce(() => fired.push(38.1), 38.1 / 384);
				transport.cancel(0.1);
				transport.start(0);
			}, 0.15);
			expect(fired).to.deep.equal([38.1]);
		});

		it("cancels scheduleRepeat events starting at or after a fractional tick", async () => {
			const cancelledFired: number[] = [];
			const keptFired: number[] = [];
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				// 0.1s = 38.4 ticks at 120 BPM, 192 PPQ
				transport.scheduleRepeat(
					(time) => cancelledFired.push(time),
					0.05,
					0.1
				);
				transport.scheduleRepeat(
					(time) => keptFired.push(time),
					0.05,
					38.1 / 384
				);
				transport.cancel(0.1);
				transport.start(0);
			}, 0.24);
			expect(cancelledFired).to.deep.equal([]);
			expect(keptFired).to.have.lengthOf(3);
			expect(keptFired[0]).to.be.closeTo(38.1 / 384, 0.005);
		});

		it("keeps active scheduleRepeat events started before after when cancelling while running", async () => {
			const keptFired: number[] = [];
			const cancelledFired: number[] = [];
			await Offline(({ transport }) => {
				transport.scheduleRepeat(
					(time) => keptFired.push(time),
					0.05,
					0
				);
				transport.schedule((time) => cancelledFired.push(time), 0.2);
				transport.start(0);
				return atTime(0.08, () => {
					transport.cancel(0.15);
				});
			}, 0.27);
			expect(cancelledFired).to.deep.equal([]);
			expect(keptFired).to.have.lengthOf(6);
		});

		it("updates clock ticks before emitting 'ticks' and allows seeking when paused mid-tick", () => {
			return Offline(({ transport }) => {
				let observedTicks = -1;
				transport.on("ticks", () => {
					observedTicks = transport.getTicksAtTime(transport.now());
				});
				transport.ticks = 500;
				expect(observedTicks).to.equal(500);

				// Paused mid-tick at 0.5: setting ticks = 1 should not no-op even
				// though Math.ceil(0.5) === 1.
				transport.setTicksAtTime(0.5, 0);
				observedTicks = -1;
				transport.ticks = 1;
				expect(observedTicks).to.equal(1);
				expect(transport.getTicksAtTime(0)).to.equal(1);
			});
		});

		it("invokes an event at 0 when started just after 0", async () => {
			const fired: number[] = [];
			await Offline(({ transport }) => {
				transport.schedule((time) => fired.push(time), 0);
				transport.start(1e-7);
			}, 0.1);
			expect(fired).to.have.lengthOf(1);
		});

		it("can set the position right after a stop and start", () => {
			return Offline(({ transport }) => {
				transport.start(0);
				// Sweep across render frames so we hit timestamps where
				// getTimeOfTick(getTicksAtTime(now)) rounds just below now.
				return () => {
					transport.stop().start();
					transport.seconds = 2;
					expect(transport.seconds).to.be.closeTo(2, 0.01);
				};
			}, 1);
		});

		it("does not reset position to 0 when redefining loop points after stop (#1078)", () => {
			return Offline(({ transport }) => {
				transport.loop = true;
				transport.setLoopPoints(8, 15);
				transport.seconds = 8;
				transport.start(0);
				let restartTime = 0;
				return [
					atTime(
						0.2,
						holdClock(transport, (time) => {
							restartTime = time;
							transport.stop();
							transport.setLoopPoints(4, 6);
							transport.seconds = 4;
							expect(transport.seconds).to.be.closeTo(4, 0.01);
							transport.start();
						})
					),
					atTime(0.35, (time) => {
						expect(transport.seconds).to.be.closeTo(
							4 + (time - restartTime),
							0.02
						);
					}),
				];
			}, 0.4);
		});

		it("preserves fractional tick precision in loopStart and loopEnd getters", () => {
			return Offline(({ transport }) => {
				transport.bpm.value = 123;
				transport.loopStart = 0.5;
				transport.loopEnd = 1.5;
				expect(transport.loopStart).to.be.closeTo(0.5, 1e-6);
				expect(transport.loopEnd).to.be.closeTo(1.5, 1e-6);
			});
		});

		it("does not scale repeat step epsilon for long intervals", async () => {
			const fired: number[] = [];
			await Offline(({ transport }) => {
				// 16m = 12288 ticks; starting 0.01 ticks past 0 should not snap back
				// to step 0 or leak a duplicate event.
				transport.scheduleRepeat((time) => fired.push(time), "16m", 0);
				transport.start(0, 0.01 / 384);
			}, 0.1);
			expect(fired).to.deep.equal([]);
		});

		it("cancels an event on a tick boundary when after converts just under it", async () => {
			const fired: string[] = [];
			await Offline(({ transport }) => {
				transport.bpm.value = 130;
				// 3 sixteenth notes is 144 ticks ("0:0:3"), which converts via seconds
				// to 143.99999999999997 ticks
				const boundary = Time("16n").toSeconds() * 3;
				transport.schedule(() => fired.push("before"), Ticks(143.5));
				transport.schedule(() => fired.push("at-seconds"), boundary);
				transport.schedule(() => fired.push("at-musical"), "0:0:3");
				transport.cancel(boundary);
				transport.start(0, "143i");
			}, 0.05);
			expect(fired).to.deep.equal(["before"]);
		});

		it("scheduled event anywhere along the timeline", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = transport.now();
				transport.schedule((time) => {
					expect(time).to.be.closeTo(startTime + 0.5, 0.001);
					wasCalled = true;
				}, 0.5);
				transport.start(startTime);
			}, 0.6);
			expect(wasCalled).to.equal(true);
		});

		it("can schedule multiple events and invoke them in the right order", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				let first = false;
				transport.schedule(() => {
					first = true;
				}, 0.1);
				transport.schedule(() => {
					expect(first).to.equal(true);
					wasCalled = true;
				}, 0.11);
				transport.start();
			}, 0.2);
			expect(wasCalled).to.equal(true);
		});

		it("invokes the event again if the timeline is restarted", async () => {
			let iterations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.schedule(() => {
					iterations++;
				}, 0.05);
				transport.start(0).stop(0.1).start(0.2);
			}, 0.3);
			expect(iterations).to.be.equal(2);
		});

		it("can add an event after the Transport is started", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0);
				let wasScheduled = false;
				return (time) => {
					if (time > 0.1 && !wasScheduled) {
						wasScheduled = true;
						transport.schedule(() => {
							wasCalled = true;
						}, 0.15);
					}
				};
			}, 0.3);
			expect(wasCalled).to.equal(true);
		});

		it("warns if the scheduled time was not used in the callback", async () => {
			await Offline(({ transport }) => {
				const synth = new Synth();
				transport.schedule(() => {
					warns(() => {
						synth.triggerAttackRelease("C2", 0.1);
					});
				}, 0);
				transport.start(0);
			}, 0.3);
		});
	});

	context("scheduleRepeat", () => {
		it("can schedule a repeated event", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.scheduleRepeat(noOp, 1);
				expect(eventID).to.be.a("number");
			});
		});

		it("scheduled event gets invoked with the time of the event", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eventID = transport.scheduleRepeat(
					(time) => {
						expect(time).to.be.closeTo(startTime, 0.01);
						invoked = true;
						transport.clear(eventID);
					},
					1,
					0
				);
				transport.start(startTime);
			}, 0.3);
			expect(invoked).to.equal(true);
		});

		it("can cancel the timeline of scheduleRepeat", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.scheduleRepeat(
					() => {
						throw new Error("should not call this");
					},
					0.01,
					0
				);
				transport.cancel(0);
				transport.start(0);
			});
		});

		it("can schedule events with TransportTime", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eighth = transport.toSeconds("8n");
				transport.scheduleRepeat(
					(time) => {
						expect(time).to.be.closeTo(startTime + eighth, 0.01);
						invoked = true;
					},
					"1n",
					TransportTime("8n")
				);
				transport.start(startTime);
			}, 0.4);
			expect(invoked).to.equal(true);
		});

		it("can clear a scheduled event", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.scheduleRepeat(
					() => {
						throw new Error("should not call this function");
					},
					1,
					0
				);
				transport.clear(eventID);
				transport.stop();
			});
		});

		it("can be scheduled in the future", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eventID = transport.scheduleRepeat(
					(time) => {
						transport.clear(eventID);
						expect(time).to.be.closeTo(startTime + 0.2, 0.01);
						invoked = true;
					},
					1,
					0.2
				);
				transport.start(startTime);
			}, 0.5);
			expect(invoked).to.equal(true);
		});

		it("repeats a repeat event", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.scheduleRepeat(
					() => {
						invocations++;
					},
					0.1,
					0
				);
				transport.start();
			}, 0.51);
			expect(invocations).to.equal(6);
		});

		it("repeats at the repeat interval", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				let repeatTime = -1;
				transport.scheduleRepeat(
					(time) => {
						if (repeatTime !== -1) {
							expect(time - repeatTime).to.be.closeTo(0.1, 0.01);
						}
						repeatTime = time;
						wasCalled = true;
					},
					0.1,
					0
				);
				transport.start();
			}, 0.5);
			expect(wasCalled).to.equal(true);
		});

		it("can schedule multiple events and invoke them in the right order", async () => {
			let first = false;
			let second = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const firstID = transport.scheduleRepeat(
					() => {
						first = true;
						transport.clear(firstID);
					},
					1,
					0.1
				);
				const secondID = transport.scheduleRepeat(
					() => {
						transport.clear(secondID);
						expect(first).to.equal(true);
						second = true;
					},
					1,
					0.11
				);
				transport.start();
			}, 0.3);
			expect(first);
			expect(second);
		});

		it("repeats for the given interval", async () => {
			let repeatCount = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.scheduleRepeat(
					(time) => {
						repeatCount++;
					},
					0.1,
					0,
					0.5
				);
				transport.start();
			}, 0.61);
			expect(repeatCount).to.equal(5);
		});

		it("can add an event after the Transport is started", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0);
				let wasScheduled = false;
				const times = [0.15, 0.3];
				return (time) => {
					if (time > 0.1 && !wasScheduled) {
						wasScheduled = true;
						transport.scheduleRepeat(
							(repeatedTime) => {
								expect(repeatedTime).to.be.closeTo(
									times[invocations],
									0.01
								);
								invocations++;
							},
							0.15,
							0.15
						);
					}
				};
			}, 0.31);
			expect(invocations).to.equal(2);
		});

		it("can add an event to the past after the Transport is started", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0);
				let wasScheduled = false;
				const times = [0.15, 0.25];
				return (time) => {
					if (time >= 0.12 && !wasScheduled) {
						wasScheduled = true;
						transport.scheduleRepeat(
							(repeatedTime) => {
								expect(repeatedTime).to.be.closeTo(
									times[invocations],
									0.01
								);
								invocations++;
							},
							0.1,
							0.05
						);
					}
				};
			}, 0.3);
			expect(invocations).to.equal(2);
		});

		it("fires at the exact start offset on fractional-tick repeat boundaries", async () => {
			const times: number[] = [];
			await Offline(({ transport }) => {
				transport.scheduleRepeat(
					(time) => {
						times.push(time);
					},
					0.1,
					0
				);
				// At 120 bpm, 0.3s / 0.1s in ticks evaluates to 3.000000000000001
				transport.start(0, 0.3);
			}, 0.25);
			expect(times.length).to.equal(3);
			expect(times[0]).to.be.closeTo(0, 0.001);
			expect(times[1]).to.be.closeTo(0.1, 0.001);
			expect(times[2]).to.be.closeTo(0.2, 0.001);
		});

		it("does not accumulate drift on fractional-tick repeat intervals", async () => {
			const times: number[] = [];
			await Offline(({ transport }) => {
				transport.bpm.value = 67;
				transport.scheduleRepeat(
					(time) => {
						times.push(time);
					},
					0.05,
					0
				);
				transport.start(0);
			}, 1.01);
			expect(times.length).to.equal(21);
			times.forEach((time, i) => {
				expect(time).to.be.closeTo(i * 0.05, 1e-5);
			});
		});
	});

	context("scheduleOnce", () => {
		it("can schedule a single event on the timeline", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.scheduleOnce(() => {}, 0);
				expect(eventID).to.be.a("number");
			});
		});

		it("scheduled event gets invoked with the time of the event", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eventID = transport.scheduleOnce((time) => {
					invoked = true;
					transport.clear(eventID);
					expect(time).to.be.closeTo(startTime, 0.01);
				}, 0);
				transport.start(startTime);
			}, 0.2);
			expect(invoked).to.equal(true);
		});

		it("can schedule events with TransportTime", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = 0.1;
				const eighth = transport.toSeconds("8n");
				transport.scheduleOnce((time) => {
					expect(time).to.be.closeTo(startTime + eighth, 0.01);
					invoked = true;
				}, TransportTime("8n"));
				transport.start(startTime);
			}, 0.5);
			expect(invoked).to.equal(true);
		});

		it("can clear a scheduled event", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				const eventID = transport.scheduleOnce(() => {
					throw new Error("should not call this function");
				}, 0);
				transport.clear(eventID);
				transport.start();
			});
		});

		it("can be scheduled in the future", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const startTime = transport.now() + 0.1;
				const eventID = transport.scheduleOnce((time) => {
					transport.clear(eventID);
					expect(time).to.be.closeTo(startTime + 0.3, 0.01);
					invoked = true;
				}, 0.3);
				transport.start(startTime);
			}, 0.5);
			expect(invoked).to.equal(true);
		});

		it("the event is removed after is is invoked", async () => {
			let iterations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.scheduleOnce(() => {
					iterations++;
				}, 0);
				transport.start().stop("+0.1").start("+0.2");
			}, 0.5);
			expect(iterations).to.be.lessThan(2);
		});
	});

	context("events", () => {
		it("invokes start/stop/pause events", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("start", () => {
					invocations++;
				});
				transport.on("stop", () => {
					invocations++;
				});
				transport.on("pause", () => {
					invocations++;
				});
				transport.start().stop(0.1).start(0.2);
			}, 0.5);
			expect(invocations).to.equal(3);
		});

		it("does not drop the transport's stop event when stop/start outrun the clock's tick loop (#1419)", async () => {
			const stopEvents: number[] = [];
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("stop", (time) => {
					stopEvents.push(time);
				});
				transport.start(0);
				return atTime(
					0.02,
					holdClock(transport, () => {
						transport.stop(0.015);
						transport.start(0.018);
					})
				);
			}, 0.03);
			expect(stopEvents).to.deep.equal([0.015]);
		});

		it("does not fire an event scheduled after stop() from the previous run (#1502)", async () => {
			const invocations: number[] = [];
			let restartTime = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.start(0);
				return atTime(
					0.02,
					holdClock(transport, (time) => {
						transport.stop(time);
						// For the next run, at a position the previous run passed
						// between its last processed tick and the stop.
						transport.schedule((t) => invocations.push(t), "5i");
						restartTime = time + 0.005;
						transport.start(restartTime);
					})
				);
			}, 0.05);
			expect(invocations).to.have.length(1);
			expect(invocations[0]).to.be.at.least(restartTime);
		});

		it("invokes start event with correct offset", async () => {
			let wasCalled = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("start", (time, offset) => {
					expect(time).to.be.closeTo(0.2, 0.01);
					expect(offset).to.be.closeTo(0.5, 0.001);
					wasCalled = true;
				});
				transport.start(0.2, "4n");
			}, 0.3);
			expect(wasCalled).to.equal(true);
		});

		it("invokes the event just before the scheduled time", async () => {
			let invoked = false;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("start", (time, offset) => {
					expect(time - transport.context.currentTime).to.be.closeTo(
						0,
						0.01
					);
					expect(offset).to.equal(0);
					invoked = true;
				});
				transport.start(0.2);
			}, 0.3);
			expect(invoked).to.equal(true);
		});

		it("passes in the time argument to the events", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const now = transport.now();
				transport.on("start", (time) => {
					invocations++;
					expect(time).to.be.closeTo(now + 0.1, 0.01);
				});
				transport.on("stop", (time) => {
					invocations++;
					expect(time).to.be.closeTo(now + 0.2, 0.01);
				});
				transport.start("+0.1").stop("+0.2");
			}, 0.3);
			expect(invocations).to.equal(2);
		});

		it("invokes the 'loop' method on loop", async () => {
			let loops = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				const sixteenth = transport.toSeconds("16n");
				transport.setLoopPoints(0, sixteenth);
				transport.loop = true;
				let lastLoop = -1;
				transport.on("loop", (time) => {
					loops++;
					if (lastLoop !== -1) {
						expect(time - lastLoop).to.be.closeTo(sixteenth, 0.001);
					}
					lastLoop = time;
				});
				transport.start(0).stop(sixteenth * 5.1);
			}, 0.7);
			expect(loops).to.equal(5);
		});

		it("emits the 'cancel' event with the cancel time in seconds", async () => {
			const times: number[] = [];
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.on("cancel", (after) => {
					times.push(after);
				});
				transport.cancel();
				transport.cancel("4n");
			}, 0.1);
			expect(times).to.deep.equal([0, 0.5]);
		});
	});

	context("swing", () => {
		it("can get/set the swing subdivision", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.swingSubdivision = "8n";
				expect(transport.swingSubdivision).to.equal("8n");
				transport.swingSubdivision = "4n";
				expect(transport.swingSubdivision).to.equal("4n");
			});
		});

		it("can get/set the swing amount", () => {
			return Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.swing = 0.5;
				expect(transport.swing).to.equal(0.5);
				transport.swing = 0;
				expect(transport.swing).to.equal(0);
			});
		});

		it("can swing", async () => {
			let invocations = 0;
			await Offline((context) => {
				const transport = new TransportInstance({ context });
				transport.swing = 1;
				transport.swingSubdivision = "8n";
				const eightNote = transport.toSeconds("8n");
				// downbeat, no swing
				transport.schedule((time) => {
					invocations++;
					expect(time).is.closeTo(0, 0.001);
				}, 0);
				// eighth note has swing
				transport.schedule((time) => {
					invocations++;
					expect(time).is.closeTo((eightNote * 5) / 3, 0.001);
				}, "8n");
				// sixteenth note is also swung
				transport.schedule((time) => {
					invocations++;
					expect(time).is.closeTo(eightNote, 0.05);
				}, "16n");
				// no swing on the quarter
				transport.schedule((time) => {
					invocations++;
					expect(time).is.closeTo(eightNote * 2, 0.001);
				}, "4n");
				transport.start(0).stop(0.7);
			}, 0.7);
			expect(invocations).to.equal(4);
		});

		it("does not apply swing to a fractional start offset on a downbeat tick", async () => {
			let firedTime = -1;
			await Offline(({ transport }) => {
				transport.swing = 1;
				transport.swingSubdivision = "8n";
				// 192.4 ticks is inside the downbeat tick 192 at 120 BPM (384 ticks/s)
				const offsetSeconds = 192.4 / 384;
				transport.schedule((time) => {
					firedTime = time;
				}, offsetSeconds);
				transport.start(0, offsetSeconds);
			}, 0.2);
			expect(firedTime).to.be.closeTo(0, 0.001);
		});
	});
});
