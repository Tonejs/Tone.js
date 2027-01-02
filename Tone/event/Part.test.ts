import { expect } from "chai";

import { BasicTests } from "../../test/helper/Basic.js";
import { atTime, Offline } from "../../test/helper/Offline.js";
import { Time } from "../core/type/Time.js";
import { noOp } from "../core/util/Interface.js";
import { Part } from "./Part.js";
import { Sequence } from "./Sequence.js";
import { ToneEvent } from "./ToneEvent.js";

describe("Part", () => {
	BasicTests(Part);

	context("Constructor", () => {
		it("takes a callback and an array of values", async () => {
			await Offline(() => {
				const callback = noOp;
				const part = new Part(callback, [0, 1, 2]);
				expect(part.callback).to.equal(callback);
				expect(part.length).to.equal(3);
				part.dispose();
			});
		});

		it("can be constructed with no arguments", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				part.dispose();
			});
		});

		it("can get its values as an object", async () => {
			await Offline(() => {
				const part = new Part(noOp, [[0, "C4"]]);
				expect(part.get().loop).to.equal(false);
				part.dispose();
			});
		});

		it("can pass in arguments in options object", async () => {
			await Offline(() => {
				const callback = noOp;
				const part = new Part({
					callback,
					events: [0, 1, 2],
					humanize: true,
					loop: true,
					loopEnd: "4n",
					probability: 0.3,
				});
				expect(part.callback).to.equal(callback);
				expect(part.length).to.equal(3);
				expect(part.loop).to.be.true;
				expect(part.loopEnd).to.equal(Time("4n").valueOf());
				expect(part.probability).to.equal(0.3);
				expect(part.humanize).to.be.true;
				part.dispose();
			});
		});
	});

	context("Adding / Removing / Getting Events", () => {
		it("can take events in the constructor as an array of times", async () => {
			await Offline(() => {
				const part = new Part(noOp, ["0", "8n", "4n"]);
				expect(part.length).to.equal(3);
				part.dispose();
			});
		});

		it("can take events in the constructor as an array of times and values", async () => {
			await Offline(() => {
				const part = new Part(noOp, [
					["0", "C4"],
					["8n", "D3"],
					["4n", "E4"],
				]);
				expect(part.length).to.equal(3);
				part.dispose();
			});
		});

		it("can retrieve an event using 'at'", async () => {
			await Offline(() => {
				const part = new Part(noOp, [
					["0", 0],
					["8n", "C2"],
					["4n", 2],
				]);
				expect(part.length).to.equal(3);
				expect(part.at(0)).to.be.instanceof(ToneEvent);
				expect((part.at(0) as ToneEvent).value).to.equal(0);
				expect((part.at("8n") as ToneEvent).value).to.equal("C2");
				expect((part.at("4n") as ToneEvent).value).to.equal(2);
				expect(part.at("2n")).to.be.null;
				part.dispose();
			});
		});

		it("can set the value of an existing event with 'at'", async () => {
			await Offline(() => {
				const part = new Part({
					events: [[0, "C3"]],
				});
				expect(part.length).to.equal(1);
				expect((part.at(0) as ToneEvent).value).to.equal("C3");
				part.at(0, "C4");
				expect((part.at(0) as ToneEvent).value).to.equal("C4");
				part.dispose();
			});
		});

		it("can take events in the constructor as an array of objects", async () => {
			await Offline(() => {
				const part = new Part(noOp, [
					{
						note: "C3",
						time: 0.3,
					},
					{
						note: "D3",
						time: 1,
					},
				]);
				expect(part.length).to.equal(2);
				expect((part.at(0.3) as ToneEvent).value).to.be.an("object");
				expect((part.at(0.3) as ToneEvent).value.note).to.equal("C3");
				part.dispose();
			});
		});

		it("can cancel event changes", async () => {
			let count = 0;
			await Offline(({ transport }) => {
				const part = new Part(
					(time) => {
						count++;
					},
					[
						{
							note: "C3",
							time: 0,
						},
						{
							note: "D3",
							time: 0.2,
						},
					]
				)
					.start(0)
					.stop(0.1);
				part.cancel(0.1);
				transport.start(0);
			}, 0.3);
			expect(count).to.equal(2);
		});

		it("cancels everything and can be started again when no time is given to 'cancel'", async () => {
			const invokedAt: number[] = [];
			await Offline(({ transport }) => {
				const part = new Part(
					(time) => {
						invokedAt.push(time);
					},
					[0, 0.2]
				).start(0);
				transport.start(0);
				return atTime(0.1, () => {
					expect(part.state).to.equal("started");
					part.cancel();
					expect(part.state).to.equal("stopped");
					part.start(0.3);
					expect(part.state).to.equal("stopped");
				});
			}, 0.6);
			expect(invokedAt.length).to.equal(3);
			expect(invokedAt[0]).to.be.closeTo(0, 0.01);
			expect(invokedAt[1]).to.be.closeTo(0.3, 0.01);
			expect(invokedAt[2]).to.be.closeTo(0.5, 0.01);
		});

		it("cancels a part started with an offset", async () => {
			await Offline(({ transport }) => {
				const part = new Part(() => {
					throw new Error("should not be called");
				}, [0, 1]).start(0, 0.9);
				part.cancel(0);
				expect(part.state).to.equal("stopped");
				transport.start(0);
			}, 0.3);
		});

		it("cancels a looping part started with an offset via transport.cancel(0)", async () => {
			await Offline(({ transport }) => {
				const part = new Part(() => {
					throw new Error("should not be called");
				}, [0, 0.25]);
				part.loop = true;
				part.loopEnd = 0.5;
				part.start(0, 1.05);
				transport.cancel(0);
				transport.start(0);
			}, 0.6);
		});

		it("can add an event as a time and value", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				part.add(1, "D3");
				expect(part.length).to.equal(1);
				expect((part.at(1) as ToneEvent).value).to.equal("D3");
				part.dispose();
			});
		});

		it("can add an event as an object", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				part.add({
					duration: "8n",
					note: "D4",
					time: 0.5,
				});
				expect(part.length).to.equal(1);
				expect((part.at(0.5) as ToneEvent).value).to.be.an("object");
				expect(
					(part.at(0.5) as ToneEvent).value.duration
				).to.deep.equal("8n");
				expect((part.at(0.5) as ToneEvent).value.note).to.deep.equal(
					"D4"
				);
				part.dispose();
			});
		});

		it("can add another part", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				const subPart = new Part({
					events: [0, 0.5],
				});
				part.add(0.2, subPart);
				expect(part.length).to.equal(1);
				expect(part.at(0.2)).to.equal(subPart);
				part.dispose();
			});
		});

		it("can add a sequence", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				const subPart = new Sequence({
					events: [0, 1, 2, 3],
				});
				part.add(0.2, subPart);
				expect(part.length).to.equal(1);
				expect(part.at(0.2)).to.equal(subPart);
				part.dispose();
			});
		});

		it("can remove an event by time", async () => {
			await Offline(() => {
				const part = new Part({
					events: [
						[0.2, "C3"],
						[0.2, "C4"],
					],
				});
				expect(part.length).to.equal(2);
				part.remove(0.2);
				expect(part.length).to.equal(0);
				part.dispose();
			});
		});

		it("can remove an event when time differs within epsilon", async () => {
			await Offline(({ transport }) => {
				transport.bpm.value = 90;
				// 7 eighth-note triplets = 448 ticks, converts via seconds to 447.99999999999994
				const part = new Part({
					events: [["448i", "C3"]],
				});
				expect(part.length).to.equal(1);
				part.remove(Time("8t").toSeconds() * 7);
				expect(part.length).to.equal(0);
				part.dispose();
			});
		});

		it("can remove an event by time and value", async () => {
			await Offline(() => {
				const secondEvent = {
					note: "C4",
					time: 0.2,
				};
				const part = new Part({
					events: [[0.2, "C2"], secondEvent],
				});
				expect(part.length).to.equal(2);
				part.remove(0.2, "C2");
				expect(part.length).to.equal(1);
				part.remove(secondEvent);
				expect(part.length).to.equal(0);
				part.dispose();
			});
		});

		it("added events have the same settings as the parent", async () => {
			await Offline(() => {
				const part = new Part({
					events: [
						[0.2, "C3"],
						[0.3, "C4"],
					],
					loopEnd: "1m",
					loopStart: "4n",
					probability: 0.2,
				});
				part.humanize = 0.1;
				const firstEvent = part.at(0.2) as ToneEvent;
				expect(firstEvent.humanize).to.equal(0.1);
				expect(firstEvent.probability).to.equal(0.2);
				// loop duration is the same
				expect(firstEvent.loopEnd).to.equal(Time("1m").valueOf());
				expect(firstEvent.loopStart).to.equal(Time("4n").valueOf());

				const secondEvent = part.at(0.3) as ToneEvent;
				expect(secondEvent.humanize).to.equal(0.1);
				expect(secondEvent.probability).to.equal(0.2);
				// loop duration is the same
				expect(secondEvent.loopEnd).to.equal(Time("1m").valueOf());
				expect(secondEvent.loopStart).to.equal(Time("4n").valueOf());
				part.dispose();
			});
		});

		it("will create an event using at if one wasn't there at that time", async () => {
			await Offline(() => {
				const part = new Part();
				expect(part.length).to.equal(0);
				expect((part.at(0.1, "C4") as ToneEvent).value).to.equal("C4");
				expect(part.length).to.equal(1);
				part.dispose();
			});
		});

		it("can remove all of the events", async () => {
			await Offline(() => {
				const part = new Part(noOp, [0, 1, 2, 3, 4, 5]);
				expect(part.length).to.equal(6);
				part.clear();
				expect(part.length).to.equal(0);
				part.dispose();
			});
		});
	});

	context("Part callback", () => {
		it("does not invoke get invoked until started", async () => {
			await Offline(({ transport }) => {
				const part = new Part(() => {
					throw new Error("shouldn't call this callback");
				}, [0, 0.4]);
				transport.start();
			}, 0.5);
		});

		it("is invoked after it's started", async () => {
			let invocations = 0;
			await Offline(({ transport }) => {
				const part = new Part(() => {
					invocations++;
				}, [0, 0.1]).start(0);
				transport.start();
			}, 0.2);
			expect(invocations).to.equal(2);
		});

		it("passes in the scheduled time to the callback", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				const startTime = 0.1;
				const part = new Part(
					(time) => {
						expect(time).to.be.a("number");
						expect(time - startTime).to.be.closeTo(0.5, 0.01);
						invoked = true;
					},
					[0.3]
				);
				part.start(0.2);
				transport.start(startTime);
			}, 0.62);
			expect(invoked).to.be.true;
		});

		it("passes in the value to the callback", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				const part = new Part(
					(time, thing) => {
						expect(time).to.be.a("number");
						expect(thing).to.equal("thing");
						part.dispose();
						invoked = true;
					},
					[[0, "thing"]]
				).start();
				transport.start();
			}, 0.6);
			expect(invoked).to.be.true;
		});

		it("can mute the callback", async () => {
			await Offline(({ transport }) => {
				const part = new Part(() => {
					throw new Error("shouldn't call this callback");
				}, [0, 0.1, 0.2, 0.3]).start();
				part.mute = true;
				expect(part.mute).to.be.true;
				transport.start();
			}, 0.5);
		});

		it("can trigger with some probability", async () => {
			await Offline(({ transport }) => {
				const part = new Part(() => {
					throw new Error("shouldn't call this callback");
				}, [0, 0.1, 0.2, 0.3]).start();
				part.probability = 0;
				expect(part.probability).to.equal(0);
				transport.start();
			}, 0.4);
		});

		it("invokes all of the scheduled events", async () => {
			let count = 0;
			await Offline(({ transport }) => {
				new Part(() => {
					count++;
				}, [0, 0.1, 0.2, 0.3]).start();
				transport.start();
			}, 0.4);
			expect(count).to.equal(4);
		});

		it("invokes all of the scheduled events at the correct times", async () => {
			let count = 0;
			await Offline(({ transport }) => {
				const now = transport.now() + 0.1;
				new Part(
					(time, value) => {
						count++;
						expect(time - now).to.be.closeTo(value, 0.01);
					},
					[
						[0, 0],
						[0.1, 0.1],
						[0.2, 0.2],
					]
				).start();
				transport.start(now);
			}, 0.4);
			expect(count).to.equal(3);
		});

		it("starts an event added after the part was started", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				const part = new Part({
					events: [[0, 0]],
					loop: true,
					loopEnd: 0.2,
					callback(time, value): void {
						if (value === 1) {
							invoked = true;
						}
					},
				}).start(0);
				transport.start();
				return atTime(0.1, () => {
					part.add(0.1, 1);
				});
			}, 0.6);
			expect(invoked).to.be.true;
		});

		it("can schedule a subpart", async () => {
			let invocations = 0;
			await Offline(({ transport }) => {
				const startTime = 0.1;
				const subPart = new Part({
					events: [
						[0, 1],
						[0.3, 2],
					],
				});
				const part = new Part((time, value) => {
					invocations++;
					if (value === 0) {
						expect(time - startTime).to.be.closeTo(0, 0.01);
					} else if (value === 1) {
						expect(time - startTime).to.be.closeTo(0.2, 0.01);
					} else if (value === 2) {
						expect(time - startTime).to.be.closeTo(0.5, 0.01);
						part.dispose();
					}
				})
					.add(0.2, subPart)
					.add(0, 0)
					.start(0);
				transport.start(startTime);
			}, 0.7);
			expect(invocations).to.equal(3);
		});

		it("can start with an offset", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				const startTime = 0.1;
				const part = new Part(
					(time, number) => {
						expect(time - startTime).to.be.closeTo(0.1, 0.01);
						expect(number).to.equal(1);
						invoked = true;
					},
					[
						[0, 0],
						[1, 1],
					]
				).start(0, 0.9);
				transport.start(startTime);
			}, 0.3);
			expect(invoked).to.be.true;
		});
	});

	context("Looping", () => {
		it("can be set using a boolean as an argument when created", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				new Part({
					events: [
						[0, 1],
						[0.1, 2],
					],
					loop: true,
					loopEnd: 0.2,
					callback(): void {
						callCount++;
					},
				}).start(0);
				transport.start();
			}, 0.55);
			expect(callCount).to.equal(6);
		});

		it("can be toggled off using a boolean", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				const part = new Part({
					events: [
						[0, 1],
						[0.1, 2],
					],
					loop: true,
					loopEnd: 0.2,
					callback(): void {
						callCount++;
					},
				}).start(0);
				part.loop = false;
				transport.start();
			}, 0.55);
			expect(callCount).to.equal(2);
		});

		it("can be toggled on using a boolean", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				const part = new Part({
					events: [
						[0, 1],
						[0.1, 2],
					],
					loop: false,
					loopEnd: 0.2,
					callback(): void {
						callCount++;
					},
				}).start(0);
				part.loop = true;
				transport.start();
			}, 0.55);
			expect(callCount).to.equal(6);
		});

		it("can be set to loop at a specific interval", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				let lastCall;
				const part = new Part({
					events: [0],
					loop: true,
					loopEnd: 0.25,
					callback(time): void {
						if (lastCall) {
							invoked = true;
							expect(time - lastCall).to.be.closeTo(0.25, 0.01);
						}
						lastCall = time;
					},
				}).start(0);
				transport.start();
			}, 0.7);
			expect(invoked).to.be.true;
		});

		it("a started part will be stopped if it is after the loopEnd", async () => {
			let invoked = true;
			await Offline(({ transport }) => {
				let switched = false;
				const part = new Part({
					events: [
						[0, 0],
						[0.25, 1],
					],
					loop: true,
					loopEnd: 0.5,
					callback(time, value): void {
						if (value === 1 && !switched) {
							switched = true;
							part.loopEnd = 0.2;
						} else if (switched) {
							expect(value).to.equal(0);
							invoked = true;
						}
					},
				}).start(0);
				transport.start();
			}, 0.7);
			expect(invoked).to.be.true;
		});

		it("a started part will be stopped if it is before the loopStart", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				let switched = false;
				const part = new Part({
					events: [
						[0, 0],
						[0.25, 1],
					],
					loop: true,
					loopEnd: 0.5,
					callback(time, value): void {
						if (value === 1 && !switched) {
							switched = true;
							part.loopStart = 0.2;
						} else if (switched) {
							expect(value).to.equal(1);
							invoked = true;
						}
					},
				}).start(0);
				transport.start();
			}, 0.7);
			expect(invoked).to.be.true;
		});

		it("can loop a specific number of times", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				new Part({
					events: [0, 0.1],
					loop: 3,
					loopEnd: 0.125,
					callback(): void {
						callCount++;
					},
				}).start(0.1);
				transport.start();
			}, 0.8);
			expect(callCount).to.equal(6);
		});

		it("can loop a specific number of times (different set order)", async () => {
			let callCount = 0;
			const times = [0.1, 0.2, 0.4, 0.5];
			await Offline(({ transport }) => {
				const part = new Part({
					events: [0, 0.1],
					callback(time): void {
						expect(times[callCount]).to.be.closeTo(time, 0.01);
						callCount++;
					},
				}).start(0.1);
				part.loop = 2;
				part.loopEnd = 0.3;
				transport.start();
			}, 0.8);
			expect(callCount).to.equal(4);
		});

		it("plays once when loop is 1", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				new Part({
					events: [0, 0.1],
					loop: 1,
					loopEnd: 0.125,
					callback(): void {
						callCount++;
					},
				}).start(0.1);
				transport.start();
			}, 0.8);
			expect(callCount).to.equal(2);
		});

		it("plays once when loop is 0", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				new Part({
					events: [0, 0.1],
					loop: 0,
					loopEnd: 0.125,
					callback(): void {
						callCount++;
					},
				}).start(0.1);
				transport.start();
			}, 0.8);
			expect(callCount).to.equal(2);
		});

		it("plays once when loop is false", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				new Part({
					events: [0, 0.1],
					loop: false,
					loopEnd: 0.125,
					callback(): void {
						callCount++;
					},
				}).start(0.1);
				transport.start();
			}, 0.8);
			expect(callCount).to.equal(2);
		});

		it("can loop between loopStart and loopEnd", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				new Part({
					events: [
						[0, 0],
						["8n", 1],
						["8n + 16n", 2],
						["4n", 3],
					],
					loop: true,
					loopEnd: "4n",
					loopStart: "8n",
					callback(time, value): void {
						expect(value).to.be.at.least(1);
						expect(value).to.be.at.most(2);
						invoked = true;
					},
				}).start(0);
				transport.start();
			}, 0.8);
			expect(invoked).to.be.true;
		});

		it("can be started and stopped multiple times", async () => {
			let eventTimeIndex = 0;
			await Offline(({ transport }) => {
				const eventTimes = [
					[0.5, 0],
					[0.6, 1],
					[1.1, 0],
					[1.2, 1],
					[1.3, 2],
					[1.4, 0],
					[1.5, 1],
					[1.6, 2],
				];
				new Part({
					events: [
						[0, 0],
						[0.1, 1],
						[0.2, 2],
					],
					loop: true,
					loopEnd: 0.3,
					loopStart: 0,
					callback(time, value): void {
						expect(eventTimes.length).to.be.gt(eventTimeIndex);
						expect(eventTimes[eventTimeIndex][0]).to.be.closeTo(
							time,
							0.05
						);
						expect(eventTimes[eventTimeIndex][1]).to.equal(value);
						eventTimeIndex++;
					},
				})
					.start(0.3)
					.stop(0.81);
				transport.start(0.2).stop(0.61).start(0.8);
			}, 2);
			expect(eventTimeIndex).to.equal(8);
		});

		it("can adjust the loopEnd times", async () => {
			let eventTimeIndex = 0;
			await Offline(({ transport }) => {
				const eventTimes = [
					[0.5, 0],
					[0.6, 1],
					[1.1, 0],
					[1.2, 1],
					[1.3, 2],
					[1.4, 0],
					[1.5, 1],
					[1.6, 2],
				];
				const part = new Part({
					events: [
						[0, 0],
						[0.1, 1],
						[0.2, 2],
					],
					loop: true,
					loopEnd: 0.2,
					loopStart: 0,
					callback(time, value): void {
						expect(eventTimes.length).to.be.gt(eventTimeIndex);
						expect(eventTimes[eventTimeIndex][0]).to.be.closeTo(
							time,
							0.05
						);
						expect(eventTimes[eventTimeIndex][1]).to.equal(value);
						eventTimeIndex++;
					},
				})
					.start(0.3)
					.stop(0.81);
				part.loopEnd = 0.4;
				part.loopEnd = 0.3;
				transport.start(0.2).stop(0.61).start(0.8);
			}, 2);
			expect(eventTimeIndex).to.equal(8);
		});

		it("applies epsilon comparisons when updating loop boundaries", async () => {
			const fired: (string | number)[] = [];
			await Offline(({ transport }) => {
				// 120 BPM, 192 PPQ = 384 ticks/s
				const part = new Part({
					events: [
						[0, "start"],
						[0.25, "mid"],
						[0.5, "end"],
					],
					callback: (_time, value) => fired.push(value),
				}).start(0);
				// loopStart a hair above 0 and loopEnd a hair above 0.5 (192 ticks)
				part.loop = true;
				part.loopStart = 1e-7 / 384;
				part.loopEnd = (192 + 1e-7) / 384;
				transport.start(0);
			}, 0.9);
			// "start" should stay included, "end" should be excluded on both iterations
			expect(fired).to.deep.equal(["start", "mid", "start", "mid"]);
		});

		it("reports the progress of the loop", async () => {
			let callCount = 0;
			await Offline(({ transport }) => {
				const part = new Part({
					events: [0],
					loop: true,
					loopEnd: 1,
					loopStart: 0,
					callback(): void {
						callCount++;
					},
				}).start(0);
				transport.start(0);
				return (time) => {
					expect(part.progress).to.be.closeTo(time, 0.01);
				};
			}, 0.8);
			expect(callCount).to.equal(1);
		});

		it("can start a loop with an offset", async () => {
			let iteration = 0;
			await Offline(({ transport }) => {
				const now = transport.now();
				const part = new Part(
					(time, number) => {
						if (iteration === 0) {
							expect(number).to.equal(1);
							expect(time - now).to.be.closeTo(0.2, 0.05);
						} else if (iteration === 1) {
							expect(number).to.equal(0);
						}
						iteration++;
					},
					[
						[0, 0],
						[0.25, 1],
					]
				);
				part.loop = true;
				part.loopEnd = 0.5;
				part.start(0, 1.05);
				transport.start(0);
			}, 0.6);
			expect(iteration).to.equal(2);
		});

		it("can start a loop with an offset before loop start", async () => {
			let iteration = 0;
			await Offline(({ transport }) => {
				const part = new Part(
					(time, number) => {
						if (iteration === 0) {
							expect(number).to.equal(0);
						} else if (iteration === 1) {
							expect(number).to.equal(1);
						} else if (iteration === 2) {
							expect(number).to.equal(2);
						} else if (iteration === 3) {
							expect(number).to.equal(1);
						} else if (iteration === 4) {
							expect(number).to.equal(2);
						}
						iteration++;
					},
					[
						[0, 0],
						[0.25, 1],
						[0.3, 2],
					]
				);
				part.loop = true;
				part.loopStart = 0.25;
				part.loopEnd = 0.5;
				part.start(0, 0);
				transport.start(part.now());
			}, 0.7);
			expect(iteration).to.equal(5);
		});
	});

	context("start position", () => {
		/**
		 * Start the part and collect the time and value of every event
		 */
		async function getEvents(
			options: ConstructorParameters<typeof Part>[0],
			start: (part: Part) => void
		) {
			const events: { time: number; value: string }[] = [];
			await Offline(({ transport }) => {
				const part = new Part({
					...options,
					callback: (time, value) => events.push({ time, value }),
				});
				start(part);
				transport.start(0);
			}, 0.85);
			return events.sort((a, b) => a.time - b.time);
		}

		function expectEvents(
			events: { time: number; value: string }[],
			expected: [number, string][]
		) {
			expect(events.map((event) => event.value)).to.deep.equal(
				expected.map(([, value]) => value)
			);
			events.forEach((event, i) => {
				expect(event.time).to.be.closeTo(expected[i][0], 0.01);
			});
		}

		it("starts at the loopStart if there is no offset", async () => {
			const events = await getEvents(
				{
					events: [
						[0, "a"],
						[0.1, "b"],
						[0.2, "c"],
						[0.3, "d"],
					],
					loop: true,
					loopStart: 0.1,
					loopEnd: 0.4,
				},
				(part) => part.start(0)
			);
			expectEvents(events, [
				[0, "b"],
				[0.1, "c"],
				[0.2, "d"],
				[0.3, "b"],
				[0.4, "c"],
				[0.5, "d"],
				[0.6, "b"],
				[0.7, "c"],
				[0.8, "d"],
			]);
		});

		it("scales the offset with the playbackRate", async () => {
			const events = await getEvents(
				{
					events: [
						[0, "a"],
						[0.2, "b"],
						[0.6, "c"],
					],
					playbackRate: 2,
				},
				(part) => part.start(0.1, 0.2)
			);
			expectEvents(events, [
				[0.1, "b"],
				[0.3, "c"],
			]);
		});

		it("scales the offset of a loop with the playbackRate", async () => {
			const events = await getEvents(
				{
					events: [
						[0, "a"],
						[0.2, "b"],
						[0.6, "c"],
					],
					loop: true,
					loopEnd: 0.8,
					playbackRate: 2,
				},
				(part) => part.start(0.1, 0.2)
			);
			expectEvents(events, [
				[0.1, "b"],
				[0.3, "c"],
				[0.4, "a"],
				[0.5, "b"],
				[0.7, "c"],
				[0.8, "a"],
			]);
		});

		it("keeps the start position when the playbackRate changes", async () => {
			const events = await getEvents(
				{
					events: [
						[0, "a"],
						[0.1, "b"],
						[0.3, "c"],
					],
				},
				(part) => {
					part.start(0.1, 0.1);
					part.playbackRate = 0.5;
				}
			);
			expectEvents(events, [
				[0.1, "b"],
				[0.5, "c"],
			]);
		});
	});

	context("playbackRate", () => {
		it("can adjust the playbackRate", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				let lastCall;
				new Part({
					events: [0, 0.5],
					loop: true,
					loopEnd: 1,
					playbackRate: 2,
					callback(time): void {
						if (lastCall) {
							invoked = true;
							expect(time - lastCall).to.be.closeTo(0.25, 0.01);
						}
						lastCall = time;
					},
				}).start(0);
				transport.start(0);
			}, 0.7);
			expect(invoked).to.be.true;
		});

		it("can adjust the playbackRate after starting", async () => {
			let invoked = false;
			await Offline(({ transport }) => {
				let lastCall;
				const part = new Part({
					events: [0, 0.25],
					loop: true,
					loopEnd: 0.5,
					playbackRate: 1,
					callback(time): void {
						if (lastCall) {
							expect(time - lastCall).to.be.closeTo(0.5, 0.01);
						} else {
							invoked = true;
							part.playbackRate = 0.5;
						}
						lastCall = time;
					},
				}).start(0);
				transport.start(0);
			}, 0.8);
			expect(invoked).to.be.true;
		});
	});

	context("scheduling", () => {
		it("throws an error if events are scheduling in the wrong order", () => {
			const part = new Part();
			part.start(1);
			expect(() => {
				part.start(0);
			}).to.throw(Error);
			part.dispose();
		});

		it("`toTicks()` with no argument matches the transport's actual current tick after a bpm change (#693)", async () => {
			let actualTicks = 0;
			let noArgTicks = 0;
			await Offline(({ transport }) => {
				transport.bpm.value = 120;
				transport.start(0);
				return atTime(0.5, () => {
					transport.bpm.value = 40;
					actualTicks = transport.getTicksAtTime(transport.now());
					noArgTicks = transport.toTicks();
				});
			}, 0.6);
			expect(noArgTicks).to.be.closeTo(actualTicks, 1);
		});

		it("does not delay a part's note when it is (re)started with no time arg while the transport is running", async () => {
			let callTime: number | undefined;
			await Offline(({ transport }) => {
				const part = new Part(
					(time) => {
						callTime = time;
					},
					[0]
				);
				transport.bpm.value = 120;
				transport.start(0);
				return atTime(0.5, () => {
					part.start();
				});
			}, 1);
			expect(callTime).to.be.closeTo(0.5, 0.02);
		});

		it("does not leave an orphaned repeat after stopping a phase-shifted note before its first occurrence", async () => {
			// a note's own repeat is phase-shifted from the part's start tick;
			// stopping before a phase-shifted note's first occurrence used to miss
			// that boundary, leaving an orphaned repeat that could later collide
			// with a subsequent restart (#864)
			const calls: number[] = [];
			await Offline(({ transport }) => {
				const part = new Part((time) => calls.push(time), [0, 0.5]);
				part.loop = true;
				part.loopEnd = 1;
				transport.bpm.value = 120;
				transport.start(0);
				part.start(0);
				// stop before the note at 0.5s into the loop ever gets to fire
				part.stop(0.1);
				// restart partway through the next cycle
				part.start(200 / 384);
			}, 2);
			expect(calls.length).to.equal(4);
		});
	});
});
